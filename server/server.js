/* Kitabi backend — serves the web app and keeps all data in a SQLite database (server/kitabi.db).
 *
 * This is the real data store behind K.DatabaseDataSource (ADR-04, ASR-1): the web app's modules
 * are unchanged; only the DataSource implementation talks to this server instead of localStorage.
 *
 * Run from the kitabi folder:   npm start      (or: node server/server.js)
 * Then open:                    http://localhost:3000
 *
 * Needs Node.js 22.13 or newer (uses the built-in node:sqlite module, no npm packages).
 *
 * API
 *   GET  /api/ping              -> { ok: true }
 *   GET  /api/db                -> { tables: { name: rows[] }, versions: { name: n }, global: n }
 *   GET  /api/version           -> { global: n }
 *   POST /api/commit            -> body { writes: [{ table, rows, baseVersion }] }
 *                                  all writes are saved in ONE SQLite transaction;
 *                                  409 if a table changed since baseVersion (optimistic concurrency)
 *   POST /api/reset             -> deletes all data (the app seeds the demo data again)
 *   GET  /db                    -> a read-only page that shows every table and its rows
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.KITABI_DB || path.join(__dirname, 'kitabi.db');

// ---------- database ----------
const db = new DatabaseSync(DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS kitabi_tables (
    name     TEXT PRIMARY KEY,
    version  INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS kitabi_records (
    table_name TEXT NOT NULL,
    position   INTEGER NOT NULL,
    record_id  TEXT,
    data       TEXT NOT NULL,
    PRIMARY KEY (table_name, position)
  );
  CREATE TABLE IF NOT EXISTS kitabi_info (
    key   TEXT PRIMARY KEY,
    value INTEGER NOT NULL
  );
  INSERT OR IGNORE INTO kitabi_info (key, value) VALUES ('global_version', 0);
`);

const q = {
  tables: db.prepare('SELECT name, version FROM kitabi_tables'),
  records: db.prepare('SELECT table_name, data FROM kitabi_records ORDER BY table_name, position'),
  tableVersion: db.prepare('SELECT version FROM kitabi_tables WHERE name = ?'),
  upsertTable: db.prepare(`INSERT INTO kitabi_tables (name, version, updated_at) VALUES (?, 1, ?)
                           ON CONFLICT(name) DO UPDATE SET version = version + 1, updated_at = excluded.updated_at`),
  deleteRecords: db.prepare('DELETE FROM kitabi_records WHERE table_name = ?'),
  insertRecord: db.prepare('INSERT INTO kitabi_records (table_name, position, record_id, data) VALUES (?, ?, ?, ?)'),
  global: db.prepare("SELECT value FROM kitabi_info WHERE key = 'global_version'"),
  bumpGlobal: db.prepare("UPDATE kitabi_info SET value = value + 1 WHERE key = 'global_version'"),
};

function globalVersion() { return q.global.get().value; }

function snapshot() {
  const tables = {}, versions = {};
  for (const t of q.tables.all()) { versions[t.name] = t.version; tables[t.name] = []; }
  for (const r of q.records.all()) (tables[r.table_name] = tables[r.table_name] || []).push(JSON.parse(r.data));
  return { tables, versions, global: globalVersion() };
}

class Conflict extends Error {}

function commit(writes) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = new Date().toISOString();
    for (const w of writes) {
      const row = q.tableVersion.get(w.table);
      const current = row ? row.version : 0;
      if (typeof w.baseVersion === 'number' && w.baseVersion !== current) throw new Conflict(w.table);
      q.upsertTable.run(w.table, now);
      q.deleteRecords.run(w.table);
      (w.rows || []).forEach((rec, i) => q.insertRecord.run(w.table, i, rec && rec.id != null ? String(rec.id) : null, JSON.stringify(rec)));
    }
    q.bumpGlobal.run();
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  const versions = {};
  for (const w of writes) versions[w.table] = q.tableVersion.get(w.table).version;
  return { versions, global: globalVersion() };
}

function reset() {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM kitabi_records; DELETE FROM kitabi_tables;');
    q.bumpGlobal.run();
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// ---------- http ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function dbPage() {
  const s = snapshot();
  const names = Object.keys(s.tables).sort();
  const parts = names.map(n => {
    const rows = s.tables[n];
    const cols = [...new Set(rows.flatMap(r => Object.keys(r || {})))];
    const cell = v => { const t = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''); return esc(t.length > 80 ? t.slice(0, 80) + '…' : t); };
    return `<h2 id="${esc(n)}">${esc(n)} <small>(${rows.length} rows, version ${s.versions[n]})</small></h2>
      <div class="wrap"><table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
      ${rows.map(r => `<tr>${cols.map(c => `<td>${cell(r[c])}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Kitabi database</title><meta http-equiv="refresh" content="10">
  <style>body{font-family:Arial,sans-serif;margin:20px;color:#222}h1{margin:0 0 4px}small{color:#777;font-weight:normal}
  nav a{margin-right:10px}.wrap{overflow-x:auto}table{border-collapse:collapse;font-size:12px;margin-bottom:18px}
  th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top;white-space:nowrap}th{background:#eef2f8}</style></head>
  <body><h1>Kitabi database (SQLite)</h1><p>File: ${esc(DB_FILE)} · ${names.length} tables · change number ${s.global} · refreshes every 10 s</p>
  <nav>${names.map(n => `<a href="#${esc(n)}">${esc(n)}</a>`).join('')}</nav>${parts || '<p>No data yet. Open the site once and the demo data is saved here.</p>'}</body></html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    if (p === '/api/ping') return send(res, 200, { ok: true });
    if (p === '/api/db' && req.method === 'GET') return send(res, 200, snapshot());
    if (p === '/api/version' && req.method === 'GET') return send(res, 200, { global: globalVersion() });
    if (p === '/api/commit' && req.method === 'POST') {
      const body = await readBody(req);
      try { return send(res, 200, commit(body.writes || [])); }
      catch (e) { if (e instanceof Conflict) return send(res, 409, { error: 'conflict', table: e.message }); throw e; }
    }
    if (p === '/api/reset' && req.method === 'POST') { reset(); return send(res, 200, { ok: true }); }
    if (p === '/db') return send(res, 200, dbPage(), 'text/html; charset=utf-8');
    // static files of the web app
    let file = path.normalize(path.join(ROOT, decodeURIComponent(p === '/' ? '/index.html' : p)));
    if (!file.startsWith(ROOT) || file.startsWith(path.join(ROOT, 'server'))) return send(res, 403, 'Forbidden', 'text/plain');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'server error', message: e.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\nKitabi is running with a SQLite database.');
  console.log('  Open on this laptop:      http://localhost:' + PORT);
  lan.forEach(ip => console.log('  Open from another device: http://' + ip + ':' + PORT + '   (same Wi-Fi)'));
  console.log('  See the database:         http://localhost:' + PORT + '/db');
  console.log('  Database file:            ' + DB_FILE);
  console.log('Press Ctrl + C to stop.\n');
});

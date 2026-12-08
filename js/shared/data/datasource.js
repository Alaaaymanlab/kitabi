/* SharedModule / Data — the DataSource interface and its implementations.
 *
 * Every repository reads and writes through a DataSource (Use an Intermediary, ASR-1).
 * Which implementation is used is chosen by configuration in app.js (Defer Binding):
 *   - MockApiDataSource : Phase 1 prototype, keeps tables in the browser's localStorage (C-2)
 *   - MemoryDataSource  : used by the automated tests (Abstract Data Sources, AS-19)
 *   - DatabaseDataSource: the Kitabi server with a SQLite database (server/server.js); only this class changes (AS-13)
 *
 * DataSource interface:
 *   read(table)  -> array of rows
 *   write(table, rows)
 *   transaction(fn) -> runs fn atomically (all writes kept or none)
 */
window.K = window.K || {};

K.MemoryDataSource = class MemoryDataSource {
  constructor(initial) { this.tables = initial ? K.util.clone(initial) : {}; this.version = 0; }
  read(table) { return K.util.clone(this.tables[table] || []); }
  write(table, rows) { this.tables[table] = K.util.clone(rows); this.version++; }
  transaction(fn) {
    const backup = K.util.clone(this.tables);
    try { return fn(); } catch (e) { this.tables = backup; this.version++; throw e; }
  }
  reset() { this.tables = {}; }
  isEmpty() { return Object.keys(this.tables).length === 0; }
};

K.MockApiDataSource = class MockApiDataSource {
  constructor(prefix) { this.prefix = prefix || 'kitabi.'; this.cache = {}; this.version = 0; }
  key(t) { return this.prefix + t; }
  read(table) {
    if (!(table in this.cache)) {
      let rows = [];
      try { rows = JSON.parse(localStorage.getItem(this.key(table)) || '[]'); } catch (e) { rows = []; }
      this.cache[table] = rows;
    }
    return K.util.clone(this.cache[table]);
  }
  write(table, rows) {
    this.version++;
    this.cache[table] = K.util.clone(rows);
    try { localStorage.setItem(this.key(table), JSON.stringify(rows)); }
    catch (e) { throw new K.AppError('Browser storage is full. Use smaller photos or reset the demo data.'); }
  }
  transaction(fn) {
    const before = {};                       // first version of every table written inside fn
    const origWrite = this.write;
    this.write = (t, rows) => {
      if (!(t in before)) before[t] = this.read(t);
      origWrite.call(this, t, rows);
    };
    try { return fn(); }
    catch (e) { Object.keys(before).forEach(t => origWrite.call(this, t, before[t])); throw e; }
    finally { this.write = origWrite; }
  }
  isEmpty() { return localStorage.getItem(this.key('meta')) === null; }
  reset() {
    Object.keys(localStorage).filter(k => k.startsWith(this.prefix)).forEach(k => localStorage.removeItem(k));
    this.cache = {};
  }
};

/** The real backend: the Kitabi server (server/server.js) keeps every table in a SQLite database.
 *  Same interface as the other data sources, so no repository, service or screen changes (ASR-1, ADR-04).
 *  - On start it loads all tables from the server; reads are served from this copy.
 *  - Every change is saved on the server at once; a transaction is saved as ONE database transaction.
 *  - Before a transaction, and at most every 1.5 s on reads, it asks the server whether another device
 *    changed the data and reloads it, so all devices see the same orders, stock and listings.
 *  - Optimistic concurrency: if another device changed a table this transaction writes (for example the
 *    last copy's stock), the server refuses the save and the user is asked to try again (ASR-2 across devices).
 */
K.DatabaseDataSource = class DatabaseDataSource {
  constructor(baseUrl) {
    this.base = baseUrl || '';
    this.cache = {}; this.versions = {}; this.global = -1;
    this.lastCheck = 0; this.tx = null; this.version = 0;
    this.loadAll();
  }
  request(method, path, body) {
    const x = new XMLHttpRequest();
    x.open(method, this.base + path, false);           // synchronous: keeps the DataSource interface unchanged
    if (body) x.setRequestHeader('Content-Type', 'application/json');
    try { x.send(body ? JSON.stringify(body) : null); }
    catch (e) { throw new K.AppError('The Kitabi server is not reachable. Check that it is running.'); }
    let data = {};
    try { data = JSON.parse(x.responseText || '{}'); } catch (e) { data = {}; }
    if (x.status === 409) { this.loadAll(); throw new K.AppError('Someone else changed this data at the same moment. Please try again.'); }
    if (x.status >= 400 || x.status === 0) throw new K.AppError('The server could not save the change (' + (data.message || x.status) + ').');
    return data;
  }
  loadAll() {
    const r = this.request('GET', '/api/db');
    this.cache = r.tables || {}; this.versions = r.versions || {}; this.global = r.global;
    this.lastCheck = Date.now(); this.version++;
  }
  sync(force) {
    if (this.tx) return;
    if (!force && Date.now() - this.lastCheck < 1500) return;
    this.lastCheck = Date.now();
    const r = this.request('GET', '/api/version');
    if (r.global !== this.global) this.loadAll();
  }
  save(tables) {
    const writes = Object.keys(tables).map(t => ({ table: t, rows: tables[t], baseVersion: this.versions[t] || 0 }));
    const r = this.request('POST', '/api/commit', { writes });
    Object.assign(this.versions, r.versions); this.global = r.global;
  }
  read(table) { this.sync(false); return K.util.clone(this.cache[table] || []); }
  write(table, rows) {
    this.version++;
    if (this.tx) {
      if (!(table in this.tx.before)) this.tx.before[table] = this.cache[table] || [];
      this.cache[table] = K.util.clone(rows);
      return;
    }
    this.cache[table] = K.util.clone(rows);
    this.save({ [table]: this.cache[table] });
  }
  transaction(fn) {
    if (this.tx) return fn();                          // nested: part of the outer transaction
    this.sync(true);                                   // start from the newest data
    this.tx = { before: {} };
    let result;
    try { result = fn(); }
    catch (e) {
      Object.keys(this.tx.before).forEach(t => { this.cache[t] = this.tx.before[t]; });
      this.tx = null; this.version++;
      throw e;
    }
    const changed = {};
    Object.keys(this.tx.before).forEach(t => { changed[t] = this.cache[t]; });
    this.tx = null;
    if (Object.keys(changed).length) this.save(changed);  // one SQLite transaction on the server
    return result;
  }
  isEmpty() { return !(this.cache.meta && this.cache.meta.length); }
  reset() { this.request('POST', '/api/reset'); this.cache = {}; this.versions = {}; this.version++; }
};

/** true when the page was opened from the Kitabi server (http://localhost:3000), false when opened as a file */
K.serverAvailable = function () {
  if (!/^https?:$/.test(location.protocol)) return false;
  try {
    const x = new XMLHttpRequest();
    x.open('GET', '/api/ping', false); x.send(null);
    return x.status === 200 && JSON.parse(x.responseText).ok === true;
  } catch (e) { return false; }
};

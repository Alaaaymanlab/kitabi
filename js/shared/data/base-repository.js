/* SharedModule / Data — BaseRepository.
 * Services never touch the DataSource directly: they go through a repository,
 * and every repository extends this class (Fig. 2.4: "All 17 repositories extend BaseRepository").
 */
window.K = window.K || {};

K.BaseRepository = class BaseRepository {
  /** @param {object} dataSource any DataSource implementation  @param {string} table */
  constructor(dataSource, table) { this.ds = dataSource; this.table = table; }

  all() { return this.ds.read(this.table); }
  find(predicate) { return this.all().filter(predicate); }
  findOne(predicate) { return this.all().find(predicate) || null; }
  findById(id) { return this.findOne(r => String(r.id) === String(id)); }

  nextId(rows) { return rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1; }

  insert(row) {
    const rows = this.all();
    const saved = Object.assign({}, row, { id: row.id != null ? row.id : this.nextId(rows) });
    rows.push(saved);
    this.ds.write(this.table, rows);
    return saved;
  }
  update(id, patch) {
    const rows = this.all();
    const i = rows.findIndex(r => String(r.id) === String(id));
    if (i < 0) throw new K.AppError('Record not found.');
    rows[i] = Object.assign({}, rows[i], patch);
    this.ds.write(this.table, rows);
    return rows[i];
  }
  remove(id) { this.ds.write(this.table, this.all().filter(r => String(r.id) !== String(id))); }
  removeWhere(predicate) { this.ds.write(this.table, this.all().filter(r => !predicate(r))); }
  replaceAll(rows) { this.ds.write(this.table, rows); }
};

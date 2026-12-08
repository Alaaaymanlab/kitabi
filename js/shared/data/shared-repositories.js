/* SharedModule / Data — SettingsRepository and AuditRepository. */
window.K = window.K || {};

K.SettingsRepository = class SettingsRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'settings'); }
  get() { return this.all()[0] || K.DEFAULT_SETTINGS; }
  save(values) { this.replaceAll([Object.assign({}, this.get(), values, { id: 1 })]); return this.get(); }
};

K.AuditRepository = class AuditRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'auditLog'); }
};

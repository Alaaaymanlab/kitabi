/* SharedModule / Logic — Clock, AuditLogger and SettingsService (Abstract Common Services). */
window.K = window.K || {};

/* ---- Clock interface: now() -> Date (NFR-TE-05, AS-21) ---- */
K.SystemClock = class SystemClock {
  constructor(settingsRepo) { this.settingsRepo = settingsRepo; }
  /** Real time, plus an optional demo offset the admin can set to show overdue rentals. */
  now() {
    const s = this.settingsRepo ? this.settingsRepo.get() : null;
    const offset = s && s.demoDayOffset ? Number(s.demoDayOffset) : 0;
    return new Date(Date.now() + offset * K.util.DAY);
  }
};
K.TestClock = class TestClock {
  constructor(date) { this.fixed = new Date(date || '2026-11-01T10:00:00'); }
  now() { return new Date(this.fixed); }
  setDate(d) { this.fixed = new Date(d); }
  advanceDays(n) { this.fixed = K.util.addDays(this.fixed, n); }
  advanceMinutes(n) { this.fixed = new Date(this.fixed.getTime() + n * 60000); }
};

/* ---- Settings (NFR-MO-05): business parameters changed without code changes ---- */
K.DEFAULT_SETTINGS = {
  id: 1,
  rentalPeriods: [7, 14, 30],      // FR-36
  lateFeePerDay: 5,                // FR-39 (EGP per day)
  deliveryFee: 40,                 // FR-21 (EGP)
  freeDeliveryFrom: 1000,          // orders above this have free delivery
  lowStockThreshold: 3,            // FR-70
  reservationMinutes: 15,          // NFR-RE-03
  paymentGatewayMode: 'success',   // mock gateway: success | failure | timeout | outage  (AS-20, AS-08)
  demoDayOffset: 0,                // demo only: move "today" forward to show overdue rentals
};

K.SettingsService = class SettingsService {
  constructor(settingsRepo, auth, audit) { this.repo = settingsRepo; this.auth = auth; this.audit = audit; }
  get() { return Object.assign({}, K.DEFAULT_SETTINGS, this.repo.get()); }
  update(token, values) {
    const user = this.auth.requireRole(token, 'Admin', 'change settings');
    const clean = {};
    if (values.rentalPeriods != null) {
      const p = String(values.rentalPeriods).split(',').map(x => parseInt(x, 10)).filter(x => x > 0);
      if (!p.length) throw new K.AppError('Enter at least one rental period, e.g. 7,14,30.');
      clean.rentalPeriods = p;
    }
    ['lateFeePerDay', 'deliveryFee', 'freeDeliveryFrom', 'lowStockThreshold', 'reservationMinutes', 'demoDayOffset'].forEach(k => {
      if (values[k] != null && values[k] !== '') {
        const n = Number(values[k]);
        if (isNaN(n) || (n < 0 && k !== 'demoDayOffset')) throw new K.AppError('Invalid value for ' + k + '.');
        clean[k] = n;
      }
    });
    if (values.paymentGatewayMode) clean.paymentGatewayMode = values.paymentGatewayMode;
    const saved = this.repo.save(clean);
    this.audit.log(user.id, 'Changed settings: ' + Object.keys(clean).join(', '), true);
    return saved;
  }
};

/* ---- AuditLogger (NFR-SE-07, Maintain Audit Trail) ---- */
K.AuditLogger = class AuditLogger {
  constructor(auditRepo, clock) { this.repo = auditRepo; this.clock = clock; }
  log(userId, action, allowed) {
    this.repo.insert({ userId: userId || null, action, allowed: allowed !== false, time: this.clock.now().toISOString() });
  }
  recent(limit) { return this.repo.all().slice(-(limit || 50)).reverse(); }
};

/* ---- EventBus: modules announce what happened without depending on who listens (Publish-Subscribe).
   OrderModule announces "order.cancelled"; UsedBooksModule listens and puts a used copy back on sale. ---- */
K.EventBus = class EventBus {
  constructor() { this.handlers = {}; }
  on(event, fn) { (this.handlers[event] = this.handlers[event] || []).push(fn); }
  emit(event, data) { (this.handlers[event] || []).forEach(fn => fn(data)); }
};

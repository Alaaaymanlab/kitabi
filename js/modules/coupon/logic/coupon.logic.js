/* CouponModule / Logic — coupon validation (FR-24) and admin management (FR-74..76).
 * Uses no other module (Restrict Dependencies).
 */
window.K = window.K || {};

K.CouponService = class CouponService {
  constructor(c) { this.c = c; this.repo = c.repos.coupons; }

  /** returns the coupon if it can be used now, otherwise throws a clear message */
  validate(code, subtotal) {
    const cp = this.repo.findByCode(code);
    const today = this.c.clock.now();
    const err = m => { const e = new K.AppError(m); e.field = 'coupon'; throw e; };
    if (!cp) err('This coupon code does not exist.');
    if (!cp.active) err('This coupon is no longer active.');
    if (cp.validFrom && new Date(cp.validFrom) > today) err('This coupon starts on ' + cp.validFrom + '.');
    if (cp.validUntil && new Date(cp.validUntil + 'T23:59:59') < today) err('This coupon expired on ' + cp.validUntil + '.');
    if (cp.usageLimit && cp.usedCount >= cp.usageLimit) err('This coupon reached its usage limit.');
    if (cp.minSubtotal && subtotal < cp.minSubtotal) err('This coupon needs a subtotal of at least ' + cp.minSubtotal + ' EGP.');
    return cp;
  }
  discount(cp, subtotal) {
    if (!cp) return 0;
    const d = cp.type === 'percent' ? subtotal * cp.value / 100 : cp.value;
    return K.util.round2(Math.min(d, subtotal));
  }
  markUsed(code) { const cp = this.repo.findByCode(code); if (cp) this.repo.update(cp.id, { usedCount: (cp.usedCount || 0) + 1 }); }

  /* ---- admin ---- */
  list(token) { this.c.auth.requireRole(token, 'Admin', 'manage coupons'); return this.repo.all(); }
  validateInput(v, id) {
    const err = (f, m) => { const e = new K.AppError(m); e.field = f; throw e; };
    const code = (v.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3,15}$/.test(code)) err('code', 'Code must be 3–15 letters or numbers, e.g. BOOKS10.');
    if (this.repo.findOne(x => x.code === code && String(x.id) !== String(id))) err('code', 'This code already exists.');
    if (!['percent', 'fixed'].includes(v.type)) err('type', 'Choose the discount type.');
    const value = Number(v.value);
    if (!(value > 0) || (v.type === 'percent' && value > 90)) err('value', v.type === 'percent' ? 'Percent must be between 1 and 90.' : 'Value must be more than 0.');
    if (!v.validFrom) err('validFrom', 'Choose the start date.');
    if (!v.validUntil || v.validUntil < v.validFrom) err('validUntil', 'The end date must be after the start date.');
    const limit = parseInt(v.usageLimit, 10);
    if (!(limit > 0)) err('usageLimit', 'Usage limit must be 1 or more.');
    return { code, type: v.type, value, validFrom: v.validFrom, validUntil: v.validUntil, usageLimit: limit, minSubtotal: Number(v.minSubtotal) || 0 };
  }
  /** FR-74 */
  create(token, v) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'create coupons');
    const row = this.repo.insert(Object.assign(this.validateInput(v), { usedCount: 0, active: true }));
    this.c.audit.log(admin.id, 'Created coupon ' + row.code, true);
    return row;
  }
  /** FR-75 */
  edit(token, id, v) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'edit coupons');
    const row = this.repo.update(id, this.validateInput(v, id));
    this.c.audit.log(admin.id, 'Edited coupon ' + row.code, true);
    return row;
  }
  /** FR-76 */
  setActive(token, id, active) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'deactivate coupons');
    const row = this.repo.update(id, { active: !!active });
    this.c.audit.log(admin.id, (active ? 'Activated' : 'Deactivated') + ' coupon ' + row.code, true);
  }
};

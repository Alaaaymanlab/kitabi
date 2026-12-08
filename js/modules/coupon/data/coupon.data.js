/* CouponModule / Data — CouponRepository. */
window.K = window.K || {};

K.CouponRepository = class CouponRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'coupons'); }
  findByCode(code) { const c = (code || '').trim().toUpperCase(); return this.findOne(x => x.code === c); }
};

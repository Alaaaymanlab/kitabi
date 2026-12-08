/* OrderModule / Data — OrderRepository. Each order keeps its items with the price at the time of
   ordering (FR-35, NFR-RE-05) and the date of every status change (FR-33). */
window.K = window.K || {};

K.OrderRepository = class OrderRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'orders'); }
  findByCheckoutKey(key) { return this.findOne(o => o.checkoutKey === key); }
  forCustomer(customerId) { return this.find(o => o.customerId === customerId); }
};

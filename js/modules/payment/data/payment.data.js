/* PaymentModule / Data — PaymentRepository. Stores only the gateway reference and status,
   never card numbers (NFR-SE-05, AS-12). */
window.K = window.K || {};

K.PaymentRepository = class PaymentRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'payments'); }
  forOrder(orderId) { return this.find(p => p.orderId === orderId); }
};

/* PaymentModule / Logic — PaymentService (FR-28, FR-29). Uses no other module (AS-14). */
window.K = window.K || {};

K.PaymentService = class PaymentService {
  constructor(c, gateway) { this.c = c; this.repo = c.repos.payments; this.gateway = gateway; }

  /** Degradation (AS-08): when the gateway is down, the screen hides card payment */
  isCardAvailable() { return this.gateway.isAvailable(); }

  /** charges a card token and records the transaction status (FR-29) */
  pay(orderId, amount, cardToken, checkoutKey) {
    const payment = this.repo.insert({ id: K.util.uid('p'), orderId, checkoutKey, amount, method: 'Card', status: 'Pending', reference: null, createdAt: this.c.clock.now().toISOString() });
    let result;
    try { result = this.gateway.charge(amount, cardToken); }
    catch (e) {
      if (e instanceof K.GatewayTimeout) result = { status: 'Failed', reference: null, message: e.message };
      else throw e;
    }
    return this.repo.update(payment.id, { status: result.status, reference: result.reference, message: result.message });
  }
  recordCashOnDelivery(orderId, amount, checkoutKey) {
    return this.repo.insert({ id: K.util.uid('p'), orderId, checkoutKey, amount, method: 'Cash on Delivery', status: 'Pending', reference: null, createdAt: this.c.clock.now().toISOString() });
  }
  markCashCollected(orderId) {
    this.repo.forOrder(orderId).filter(p => p.method === 'Cash on Delivery').forEach(p => this.repo.update(p.id, { status: 'Succeeded' }));
  }
  forOrder(orderId) { return this.repo.forOrder(orderId); }
};

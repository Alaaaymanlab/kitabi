/* PaymentModule / External — the PaymentGateway interface and its implementations.
 *
 * PaymentGateway interface (DD-6, AS-14):
 *   isAvailable()              -> boolean (health check)
 *   tokenize(card)             -> token   (runs in the browser; card details never reach Kitabi, Limit Exposure)
 *   charge(amount, cardToken)  -> { status: 'Succeeded'|'Failed', reference, message }
 *                                 throws a GatewayTimeout after 5 seconds (Exception Detection)
 *
 * MockPaymentGateway can be set to success / failure / timeout / outage from Admin > Settings (AS-20, AS-08).
 * A new payment method (e.g. a mobile wallet) = one new class with these methods (NFR-MO-03).
 */
window.K = window.K || {};

K.GatewayTimeout = class GatewayTimeout extends K.AppError {
  constructor() { super('The payment gateway did not answer within 5 seconds.', 'GATEWAY_TIMEOUT'); }
};

K.MockPaymentGateway = class MockPaymentGateway {
  constructor(settingsRepo) { this.settingsRepo = settingsRepo; this.tokens = new Map(); this.forcedMode = null; }
  mode() { return this.forcedMode || (this.settingsRepo ? (this.settingsRepo.get().paymentGatewayMode || 'success') : 'success'); }
  setMode(m) { this.forcedMode = m; }          // used by tests
  isAvailable() { return this.mode() !== 'outage'; }

  static luhn(num) {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let n = parseInt(num[i], 10);
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n; alt = !alt;
    }
    return sum % 10 === 0;
  }
  tokenize(card) {
    if (!this.isAvailable()) throw new K.AppError('Card payment is temporarily unavailable.');
    const number = (card.number || '').replace(/\s+/g, '');
    const err = (f, m) => { const e = new K.AppError(m); e.field = f; throw e; };
    if (!/^\d{16}$/.test(number) || !K.MockPaymentGateway.luhn(number)) err('cardNumber', 'Enter a valid 16-digit card number (test card: 4242 4242 4242 4242).');
    if (!card.name || card.name.trim().length < 3) err('cardName', 'Enter the name on the card.');
    const m = /^(\d{2})\/(\d{2})$/.exec(card.expiry || '');
    if (!m || +m[1] < 1 || +m[1] > 12) err('cardExpiry', 'Expiry must be MM/YY.');
    const exp = new Date(2000 + +m[2], +m[1], 0, 23, 59);
    if (exp < new Date()) err('cardExpiry', 'This card has expired.');
    if (!/^\d{3}$/.test(card.cvv || '')) err('cardCvv', 'CVV must be 3 digits.');
    const token = 'tok_' + K.util.uid();
    this.tokens.set(token, { last4: number.slice(-4) });   // stays inside the "gateway"
    return token;
  }
  charge(amount, cardToken) {
    const mode = this.mode();
    if (mode === 'outage' || mode === 'timeout') throw new K.GatewayTimeout();
    if (!cardToken || !cardToken.startsWith('tok_')) return { status: 'Failed', reference: null, message: 'Invalid card token.' };
    if (mode === 'failure') return { status: 'Failed', reference: 'ref_' + K.util.uid(), message: 'The card was declined by the bank.' };
    return { status: 'Succeeded', reference: 'ref_' + K.util.uid(), message: 'Paid' };
  }
};

/** The real gateway client (target deployment): same interface, HTTPS with a 5-second timeout. */
K.PaymentGatewayClient = class PaymentGatewayClient {
  constructor(baseUrl) { this.baseUrl = baseUrl; }
  isAvailable() { return false; }
  tokenize() { throw new K.AppError('Real payment gateway is not connected in Phase 1.'); }
  charge() { throw new K.GatewayTimeout(); }
};

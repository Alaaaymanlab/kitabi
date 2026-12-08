/* CartCheckoutModule / Logic — CartService (FR-16..23) and CheckoutService (FR-24..30).
 * Uses InventoryModule (stock), OrderModule, PaymentModule, CouponModule
 * (and UsedBooksModule to sell an approved used copy).
 */
window.K = window.K || {};

K.CartService = class CartService {
  constructor(c) { this.c = c; this.repo = c.repos.carts; }

  owner(token) { const u = this.c.auth.verifyToken(token); return u ? 'user:' + u.id : 'guest'; }
  cart(token) { return this.repo.forOwner(this.owner(token)); }
  save(cart) { return this.repo.update(cart.id, { items: cart.items, updatedAt: this.c.clock.now().toISOString() }); }
  lineKey(l) { return l.kind === 'used' ? 'used:' + l.listingId : 'sale:' + l.bookId; }

  /** price and availability are read live, so the cart always shows the current state (FR-20) */
  priceOf(l) {
    if (l.kind === 'used') { const x = this.c.usedBooks.get(l.listingId); return x ? x.askingPrice : 0; }
    return this.c.inventory.prices(l.bookId).sale;
  }
  availableOf(l) {
    if (l.kind === 'used') { const x = this.c.usedBooks.get(l.listingId); return x && x.status === 'Approved' ? 1 : 0; }
    return this.c.inventory.available(l.bookId, 'sale');
  }

  /** FR-16 + FR-19 */
  add(token, line) {
    const u = this.c.auth.verifyToken(token);
    if (u && u.role === 'Admin') throw new K.AppError('Admins cannot place orders. Log in as a customer.');
    const cart = this.cart(token);
    const key = this.lineKey(line);
    const existing = cart.items.find(i => this.lineKey(i) === key);
    const wanted = (existing ? existing.quantity : 0) + (line.kind === 'used' ? 1 : Math.max(1, parseInt(line.quantity, 10) || 1));
    const available = this.availableOf(line);
    if (line.kind === 'used' && existing) throw new K.AppError('This used copy is already in your cart.');
    if (wanted > available) throw new K.AppError(available === 0 ? 'Sorry, this book is out of stock.' : 'Only ' + available + ' cop' + (available === 1 ? 'y is' : 'ies are') + ' available.');
    if (existing) existing.quantity = wanted;
    else cart.items.push({ kind: line.kind, bookId: Number(line.bookId), listingId: line.listingId || null, quantity: line.kind === 'used' ? 1 : wanted,
      title: line.title, author: line.author, cover: line.cover, condition: line.condition || 'New' });
    this.save(cart);
  }
  /** FR-17 + FR-19 */
  setQuantity(token, key, quantity) {
    const cart = this.cart(token);
    const line = cart.items.find(i => this.lineKey(i) === key);
    if (!line) return;
    const q = parseInt(quantity, 10);
    if (!(q >= 1)) return this.remove(token, key);
    if (line.kind === 'used' && q > 1) throw new K.AppError('There is only one copy of a used book.');
    const available = this.availableOf(line);
    if (q > available) throw new K.AppError('Only ' + available + ' cop' + (available === 1 ? 'y is' : 'ies are') + ' available.');
    line.quantity = q; this.save(cart);
  }
  /** FR-18 */
  remove(token, key) { const cart = this.cart(token); cart.items = cart.items.filter(i => this.lineKey(i) !== key); this.save(cart); }
  clear(token) { const cart = this.cart(token); cart.items = []; this.save(cart); }
  count(token) { return this.cart(token).items.reduce((n, i) => n + i.quantity, 0); }

  /** FR-20 + FR-21 — totals are recalculated on every change */
  summary(token, couponCode) {
    const s = this.c.settings.get();
    const lines = this.cart(token).items.map(i => {
      const price = this.priceOf(i); const available = this.availableOf(i);
      return Object.assign({}, i, { key: this.lineKey(i), unitPrice: price, lineTotal: K.util.round2(price * i.quantity), available, outOfStock: available < i.quantity });
    });
    const subtotal = K.util.round2(lines.filter(l => !l.outOfStock).reduce((t, l) => t + l.lineTotal, 0));
    let coupon = null, couponError = null;
    if (couponCode) { try { coupon = this.c.coupons.validate(couponCode, subtotal); } catch (e) { couponError = e.message; } }
    const discount = this.c.coupons.discount(coupon, subtotal);
    const deliveryFee = subtotal === 0 ? 0 : (subtotal - discount >= s.freeDeliveryFrom ? 0 : s.deliveryFee);
    return { lines, subtotal, discount, coupon: coupon ? coupon.code : null, couponError, deliveryFee,
      total: K.util.round2(subtotal - discount + deliveryFee), hasOutOfStock: lines.some(l => l.outOfStock) };
  }

  /** FR-23 — after login the guest cart joins the customer's saved cart (FR-22) */
  mergeGuestCart(token) {
    const u = this.c.auth.verifyToken(token);
    if (!u || u.role !== 'Customer') return 0;
    const guest = this.repo.forOwner('guest');
    if (!guest.items.length) return 0;
    const mine = this.repo.forOwner('user:' + u.id);
    let moved = 0;
    guest.items.forEach(g => {
      const key = this.lineKey(g);
      const existing = mine.items.find(i => this.lineKey(i) === key);
      const available = this.availableOf(g);
      if (existing) existing.quantity = existing.kind === 'used' ? 1 : Math.min(available, existing.quantity + g.quantity);
      else if (available > 0) mine.items.push(Object.assign({}, g, { quantity: Math.min(g.quantity, available) }));
      moved++;
    });
    this.repo.update(mine.id, { items: mine.items });
    this.repo.update(guest.id, { items: [] });
    return moved;
  }
};

K.CheckoutService = class CheckoutService {
  constructor(c) { this.c = c; }

  /** a new key for every checkout attempt (the screen creates it when the checkout page opens) */
  newCheckoutKey() { return K.util.uid('ck'); }

  /**
   * FR-24..30 — follows Figure 2.7.
   * @returns {{order, repeated?:boolean, failed?:boolean, message?:string}}
   */
  placeOrder(token, v) {
    const u = this.c.auth.requireUser(token);
    if (u.role !== 'Customer') throw new K.AccessDenied('Only customers can place orders.');
    if (!v.checkoutKey) throw new K.AppError('Missing checkout key.');

    // ASR-3: a repeated click (or retry over a slow network) returns the existing order
    const existing = this.c.orders.findByCheckoutKey(v.checkoutKey);
    if (existing) return { order: existing, repeated: true };

    const summary = this.c.cart.summary(token, v.couponCode);
    if (!summary.lines.length) throw new K.AppError('Your cart is empty.');
    if (summary.hasOutOfStock) throw new K.AppError('Some books in your cart are out of stock. Remove them or lower the quantity.');
    if (v.couponCode && summary.couponError) { const e = new K.AppError(summary.couponError); e.field = 'coupon'; throw e; }

    const address = this.c.repos.addresses.findById(v.addressId);                  // FR-25
    if (!address || address.userId !== u.id) { const e = new K.AppError('Choose a delivery address.'); e.field = 'addressId'; throw e; }
    if (!['Card', 'Cash on Delivery'].includes(v.paymentMethod)) throw new K.AppError('Choose a payment method.');   // FR-26
    if (v.paymentMethod === 'Card' && !this.c.payments.isCardAvailable()) throw new K.AppError('Card payment is temporarily unavailable. Please choose Cash on Delivery.');
    if (v.paymentMethod === 'Card' && !v.cardToken) throw new K.AppError('Card details are missing.');

    // FR-27 / ASR-2: reserve every copy atomically — if one is missing, nothing is held
    let order, reservations = [];
    this.c.ds.transaction(() => {
      if (this.c.orders.findByCheckoutKey(v.checkoutKey)) throw new K.AppError('This checkout was already submitted.', 'DUPLICATE');
      summary.lines.forEach(l => {
        if (l.kind === 'used') this.c.usedBooks.hold(l.listingId, v.checkoutKey, u.id);
        else reservations.push(this.c.inventory.reserve(l.bookId, l.quantity, 'sale', v.checkoutKey));
      });
      order = this.c.orders.createOrder({                                         // FR-35: price at order time
        customerId: u.id, checkoutKey: v.checkoutKey,
        items: summary.lines.map(l => ({ kind: l.kind, bookId: l.bookId, listingId: l.listingId, title: l.title, author: l.author, cover: l.cover, condition: l.condition, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
        subtotal: summary.subtotal, discount: summary.discount, couponCode: summary.coupon, deliveryFee: summary.deliveryFee, total: summary.total,
        address: { label: address.label, city: address.city, street: address.street, phone: address.phone },
        paymentMethod: v.paymentMethod, paymentStatus: 'Pending',
      });
    });

    // FR-28 / FR-29: card payment through the gateway; the status of the transaction is recorded
    if (v.paymentMethod === 'Card') {
      const payment = this.c.payments.pay(order.id, order.total, v.cardToken, v.checkoutKey);
      if (payment.status !== 'Succeeded') {
        // AS-24: the order is not confirmed and the held copies are released at once
        this.c.inventory.release(reservations);
        summary.lines.filter(l => l.kind === 'used').forEach(l => this.c.usedBooks.unhold(l.listingId));
        this.c.orders.setPaymentStatus(order.id, 'Failed');
        const cancelled = this.c.orders.updateStatus(order.id, 'Cancelled', 'payment failed');
        return { order: cancelled, failed: true, message: payment.message || 'The payment failed.' };
      }
      this.c.orders.setPaymentStatus(order.id, 'Paid by card', payment.reference);
    } else {
      this.c.payments.recordCashOnDelivery(order.id, order.total, v.checkoutKey);
      this.c.orders.setPaymentStatus(order.id, 'To be paid on delivery');
    }

    // confirmed: copies leave stock for good (commit), used copies are sold, coupon is used, cart is emptied
    const confirmed = this.c.orders.updateStatus(order.id, 'Confirmed');
    this.c.inventory.commit(reservations, 'Order ' + order.number);
    summary.lines.filter(l => l.kind === 'used').forEach(l => this.c.usedBooks.markSold(l.listingId, order.number));
    if (summary.coupon) this.c.coupons.markUsed(summary.coupon);
    this.c.cart.clear(token);
    this.c.notifications.notifyUser(u.id, 'Order ' + order.number + ' is confirmed. Total ' + order.total + ' EGP.', 'order', '#/orders/' + order.id);
    return { order: this.c.orders.get(confirmed.id) };
  }
};

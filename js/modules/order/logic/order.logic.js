/* OrderModule / Logic — OrderService: history, details, tracking, cancellation (FR-31..35)
 * and admin order management (FR-71, FR-72).
 * Uses InventoryModule and NotificationModule. When an order is cancelled it announces "order.cancelled"
 * on the EventBus, without knowing who listens (UsedBooksModule puts a used copy back on sale).
 *
 * Allowed status flow (NFR-RE-04):  Pending → Confirmed → Shipped → Delivered
 *                                   Pending / Confirmed → Cancelled
 */
window.K = window.K || {};

K.ORDER_FLOW = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

K.OrderService = class OrderService {
  constructor(c) { this.c = c; this.repo = c.repos.orders; }

  findByCheckoutKey(key) { return this.repo.findByCheckoutKey(key); }
  get(id) { return this.repo.findById(id); }
  setPaymentStatus(orderId, paymentStatus, reference) {
    return this.repo.update(orderId, reference ? { paymentStatus, paymentReference: reference } : { paymentStatus });
  }

  /** called by CheckoutService (Fig. 2.7) — items already carry their price at order time */
  createOrder(data) {
    const now = this.c.clock.now().toISOString();
    const number = 'KT-' + String(1000 + this.repo.all().length + 1);
    return this.repo.insert(Object.assign({}, data, {
      id: K.util.uid('o'), number, status: 'Pending', statusDates: { Pending: now }, createdAt: now,
    }));
  }

  canMove(from, to) { return (K.ORDER_FLOW[from] || []).includes(to); }

  /** the only place an order status changes; rejects anything outside the flow */
  updateStatus(orderId, status, reason) {
    const o = this.repo.findById(orderId);
    if (!o) throw new K.AppError('Order not found.');
    if (o.status === status) return o;
    if (!this.canMove(o.status, status)) throw new K.AppError('An order cannot go from ' + o.status + ' to ' + status + '.', 'BAD_STATUS');
    const dates = Object.assign({}, o.statusDates, { [status]: this.c.clock.now().toISOString() });
    const patch = { status, statusDates: dates, cancelReason: status === 'Cancelled' ? (reason || '') : (o.cancelReason || '') };
    if (status === 'Delivered' && o.paymentMethod === 'Cash on Delivery') patch.paymentStatus = 'Paid (cash on delivery)';
    const updated = this.repo.update(orderId, patch);
    if (status === 'Cancelled' && o.status !== 'Pending') this.returnStock(updated);
    if (status === 'Cancelled') this.c.events.emit('order.cancelled', updated);   // listeners: UsedBooksModule
    if (status !== 'Confirmed' || o.status !== 'Pending') {
      this.c.notifications.notifyUser(o.customerId, 'Order ' + o.number + ' is now ' + status + (reason ? ' (' + reason + ')' : '') + '.', 'order', '#/orders/' + o.id);
    }
    return updated;
  }
  /** confirmed copies go back to stock when a confirmed order is cancelled */
  returnStock(order) {
    order.items.forEach(it => {
      if (it.kind === 'sale') this.c.inventory.putBack(it.bookId, it.quantity, 'sale', 'Order ' + order.number + ' cancelled');
    });
  }

  /* ---- customer (FR-31..34) ---- */
  history(token) {
    const u = this.c.auth.requireUser(token);
    return this.repo.forCustomer(u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  /** data ownership (NFR-SE-02, AS-11): a customer sees only their own orders */
  details(token, id) {
    const u = this.c.auth.requireUser(token);
    const o = this.repo.findById(id);
    if (!o) throw new K.AppError('Order not found.');
    if (o.customerId !== u.id && u.role !== 'Admin') {
      this.c.audit.log(u.id, 'DENIED: tried to open order ' + id + ' of another customer', false);
      throw new K.AccessDenied('This order belongs to another customer.');
    }
    return o;
  }
  canCancel(o) { return o.status === 'Pending' || o.status === 'Confirmed'; }
  /** FR-34 — only before it is shipped */
  cancel(token, id) {
    const o = this.details(token, id);
    if (!this.canCancel(o)) throw new K.AppError('This order was already ' + o.status.toLowerCase() + ', so it cannot be cancelled.');
    return this.updateStatus(id, 'Cancelled', 'cancelled by customer');
  }

  /** used by ReviewModule: did this customer receive this book? */
  hasReceived(customerId, bookId) {
    return this.repo.forCustomer(customerId).some(o => o.status === 'Delivered' &&
      o.items.some(it => it.bookId === Number(bookId) && (it.kind === 'sale' || it.kind === 'used')));
  }

  /* ---- admin (FR-71, FR-72) ---- */
  all(token, status) {
    this.c.auth.requireRole(token, 'Admin', 'view all orders');
    return this.repo.all().filter(o => !status || o.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => {
      const u = this.c.repos.users.findById(o.customerId);
      return Object.assign({}, o, { customerName: u ? u.name : '?' });
    });
  }
  adminUpdateStatus(token, id, status) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'update order status');
    const before = this.repo.findById(id);
    const o = this.updateStatus(id, status, status === 'Cancelled' ? 'cancelled by the store' : '');
    this.c.audit.log(admin.id, 'Order ' + o.number + ': ' + before.status + ' → ' + status, true);
    return o;
  }
};

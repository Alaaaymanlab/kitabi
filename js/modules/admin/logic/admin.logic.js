/* AdminModule / Logic — ReportingService: dashboard and reports (FR-78..80).
 * Uses OrderModule, RentalModule and InventoryModule (Fig. 2.3).
 */
window.K = window.K || {};

K.ReportingService = class ReportingService {
  constructor(c) { this.c = c; }
  inMonth(iso, month) { return !month || (iso || '').slice(0, 7) === month; }

  dashboard(token) {
    this.c.auth.requireRole(token, 'Admin', 'open the dashboard');
    const orders = this.c.orders.all(token);
    const rentals = this.c.rentals.adminList(token);
    const today = this.c.clock.now().toISOString().slice(0, 10);
    return {
      ordersToShip: orders.filter(o => o.status === 'Confirmed').length,
      ordersShipped: orders.filter(o => o.status === 'Shipped').length,
      salesToday: K.util.round2(orders.filter(o => o.status !== 'Cancelled' && o.createdAt.slice(0, 10) === today).reduce((t, o) => t + o.total, 0)),
      activeRentals: rentals.filter(r => r.state === 'Active').length,
      overdueRentals: rentals.filter(r => r.state === 'Overdue').length,
      lowStock: this.c.inventory.lowStock(),
      latestOrders: orders.slice(0, 6),
    };
  }

  /** FR-78 */
  sales(token, month) {
    this.c.auth.requireRole(token, 'Admin', 'view the sales report');
    const orders = this.c.orders.all(token).filter(o => this.inMonth(o.createdAt, month));
    const valid = orders.filter(o => o.status !== 'Cancelled');
    const byBook = {};
    valid.forEach(o => o.items.forEach(it => {
      const k = it.title + (it.kind === 'used' ? ' (used)' : '');
      byBook[k] = byBook[k] || { title: k, quantity: 0, revenue: 0 };
      byBook[k].quantity += it.quantity; byBook[k].revenue = K.util.round2(byBook[k].revenue + it.lineTotal);
    }));
    return {
      orders: valid.length, cancelled: orders.length - valid.length,
      revenue: K.util.round2(valid.reduce((t, o) => t + o.total, 0)),
      discounts: K.util.round2(valid.reduce((t, o) => t + (o.discount || 0), 0)),
      booksSold: valid.reduce((t, o) => t + o.items.reduce((n, it) => n + it.quantity, 0), 0),
      byStatus: ['Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map(s => ({ status: s, count: orders.filter(o => o.status === s).length })),
      topBooks: Object.values(byBook).sort((a, b) => b.quantity - a.quantity).slice(0, 10),
    };
  }

  /** FR-79 */
  rentals(token, month) {
    this.c.auth.requireRole(token, 'Admin', 'view the rental report');
    const all = this.c.rentals.adminList(token);
    const started = all.filter(r => this.inMonth(r.startDate, month));
    return {
      started: started.length,
      revenue: K.util.round2(started.reduce((t, r) => t + r.price, 0)),
      lateFees: K.util.round2(started.reduce((t, r) => t + (r.lateFee || 0), 0)),
      active: all.filter(r => r.state === 'Active').length,
      overdue: all.filter(r => r.state === 'Overdue'),
      returned: started.filter(r => r.state === 'Returned').length,
    };
  }

  /** FR-80 */
  stock(token) {
    this.c.auth.requireRole(token, 'Admin', 'view the stock report');
    const t = this.c.settings.get().lowStockThreshold;
    return this.c.inventory.allStock().map(s => ({
      bookId: s.bookId, title: s.title, saleCopies: s.saleCopies, rentalCopies: s.rentalCopies,
      availableSale: this.c.inventory.available(s.bookId, 'sale'), availableRental: this.c.inventory.available(s.bookId, 'rental'),
      salePrice: s.salePrice, value: K.util.round2(s.saleCopies * s.salePrice), low: s.saleCopies <= t,
    })).sort((a, b) => a.saleCopies - b.saleCopies);
  }
};

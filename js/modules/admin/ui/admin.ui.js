/* AdminModule / UI — AdminDashboardScreen, ReportsScreen, SettingsScreen (FR-78..80, NFR-MO-05)
   and the admin navigation tabs. */
window.K = window.K || {};
K.modules.admin = K.modules.admin || {};

K.modules.admin.ui = (function () {
  const { h, money, toast, guard, field, formData, clearErrors, select, badge } = K.ui;

  function adminTabs(active) {
    const t = (key, href, label) => h('a.tab' + (active === key ? '.active' : ''), { href }, label);
    return h('nav.admin-tabs', { 'aria-label': 'Admin' },
      t('dashboard', '#/admin', 'Dashboard'), t('orders', '#/admin/orders', 'Orders'), t('books', '#/admin/books', 'Books & stock'),
      t('categories', '#/admin/categories', 'Categories'), t('authors', '#/admin/authors', 'Authors'), t('rentals', '#/admin/rentals', 'Rentals'),
      t('listings', '#/admin/listings', 'Used books'), t('reviews', '#/admin/reviews', 'Reviews'), t('coupons', '#/admin/coupons', 'Coupons'),
      t('customers', '#/admin/customers', 'Customers'), t('reports', '#/admin/reports', 'Reports'), t('settings', '#/admin/settings', 'Settings'),
      t('audit', '#/admin/audit', 'Audit log'));
  }

  function AdminDashboardScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const d = K.app.reports.dashboard(K.session.token);
    const tile = (label, value, href, kind) => h('a.tile' + (kind ? '.' + kind : ''), { href }, h('div.tile-value', String(value)), h('div.tile-label', label));
    return h('div.page', adminTabs('dashboard'), h('h1', 'Dashboard'),
      h('div.tiles',
        tile('Orders to ship', d.ordersToShip, '#/admin/orders?status=Confirmed', d.ordersToShip ? 'blue' : ''),
        tile('Orders on the way', d.ordersShipped, '#/admin/orders?status=Shipped'),
        tile('Sales today', money(d.salesToday), '#/admin/reports'),
        tile('Active rentals', d.activeRentals, '#/admin/rentals?state=Active'),
        tile('Overdue rentals', d.overdueRentals, '#/admin/rentals?state=Overdue', d.overdueRentals ? 'red' : ''),
        tile('Low-stock books', d.lowStock.length, '#/admin/reports', d.lowStock.length ? 'amber' : '')),
      h('div.grid2.top',
        h('div.card', h('h2', 'Latest orders'), K.ui.table(['Order', 'Customer', 'Total', 'Status'], d.latestOrders.map(o => [
          h('a', { href: '#/orders/' + o.id }, o.number), o.customerName, money(o.total), badge(o.status)]))),
        K.modules.inventory.ui.LowStockAlertWidget()));
  }

  function ReportsScreen(params, query) {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const month = query.month != null ? query.month : K.app.clock.now().toISOString().slice(0, 7);
    const sales = K.app.reports.sales(token, month);
    const rentals = K.app.reports.rentals(token, month);
    const stock = K.app.reports.stock(token);
    const label = month ? month : 'all time';
    const stat = (l, v) => h('div.stat', h('div.stat-value', String(v)), h('div.muted', l));
    return h('div.page', adminTabs('reports'),
      h('div.row-between', h('h1', 'Reports'),
        h('form.inline', { onsubmit: e => { e.preventDefault(); K.ui.go('/admin/reports?month=' + e.target.month.value); } },
          h('input', { type: 'month', name: 'month', value: month, 'aria-label': 'Month' }), h('button.btn', 'Show'),
          h('a.btn', { href: '#/admin/reports?month=' }, 'All time'),
          h('button.btn', { type: 'button', onclick: () => window.print() }, 'Print'))),
      h('section.card', h('h2', 'Sales report — ' + label),
        h('div.stats', stat('Orders', sales.orders), stat('Revenue', money(sales.revenue)), stat('Books sold', sales.booksSold), stat('Discounts', money(sales.discounts)), stat('Cancelled', sales.cancelled)),
        h('h3', 'Best-selling books'),
        K.ui.table(['Book', 'Copies', 'Revenue'], sales.topBooks.map(b => [h('span', { dir: 'auto' }, b.title), String(b.quantity), money(b.revenue)]))),
      h('section.card', h('h2', 'Rental report — ' + label),
        h('div.stats', stat('Rentals started', rentals.started), stat('Rental revenue', money(rentals.revenue)), stat('Late fees', money(rentals.lateFees)), stat('Active now', rentals.active), stat('Overdue now', rentals.overdue.length)),
        rentals.overdue.length ? K.ui.table(['Overdue book', 'Customer', 'Due', 'Days late', 'Late fee'], rentals.overdue.map(r => [h('span', { dir: 'auto' }, r.title), r.customerName, K.ui.date(r.dueDate), String(r.daysLate), money(r.lateFee)])) : null),
      h('section.card', h('h2', 'Stock report'),
        K.ui.table(['Book', 'For sale', 'Available', 'For rent', 'Available', 'Sale price', 'Stock value', ''], stock.map(s => [
          h('a', { href: '#/admin/stock/' + s.bookId, dir: 'auto' }, s.title), String(s.saleCopies), String(s.availableSale), String(s.rentalCopies), String(s.availableRental),
          money(s.salePrice), money(s.value), s.low ? badge('Low', 'red') : '']))));
  }

  function SettingsScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const s = K.app.settings.get();
    const form = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      guard(() => { K.app.settings.update(K.session.token, formData(form)); toast('Settings saved. They apply to new orders and rentals now.', 'ok'); K.ui.render(); }, form);
    } },
      h('h2', 'Business settings'), h('p.muted', 'These change the store rules without changing code (NFR-MO-05).'),
      h('div.grid3',
        field('Rental periods (days)', h('input', { name: 'rentalPeriods', value: s.rentalPeriods.join(',') }), 'Comma separated, e.g. 7,14,30'),
        field('Late fee per day (EGP)', h('input', { name: 'lateFeePerDay', type: 'number', min: 0, value: s.lateFeePerDay })),
        field('Delivery fee (EGP)', h('input', { name: 'deliveryFee', type: 'number', min: 0, value: s.deliveryFee }))),
      h('div.grid3',
        field('Free delivery from (EGP)', h('input', { name: 'freeDeliveryFrom', type: 'number', min: 0, value: s.freeDeliveryFrom })),
        field('Low-stock threshold', h('input', { name: 'lowStockThreshold', type: 'number', min: 0, value: s.lowStockThreshold })),
        field('Checkout hold time (minutes)', h('input', { name: 'reservationMinutes', type: 'number', min: 1, value: s.reservationMinutes }))),
      h('h2', 'Testing and demo'),
      h('div.grid2',
        field('Mock payment gateway', select('paymentGatewayMode', [
          { value: 'success', label: 'Payments succeed' }, { value: 'failure', label: 'Card is declined' },
          { value: 'timeout', label: 'Gateway times out (5 s)' }, { value: 'outage', label: 'Gateway is down (card hidden)' }], s.paymentGatewayMode), 'AS-20 and AS-08'),
        field('Move "today" forward by (days)', h('input', { name: 'demoDayOffset', type: 'number', value: s.demoDayOffset }), 'Shows overdue rentals and expired coupons (AS-21)')),
      h('button.btn.primary', { type: 'submit' }, 'Save settings'));
    return h('div.page', adminTabs('settings'), h('h1', 'Settings'), form);
  }

  function AuditLogScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const list = K.app.audit.recent(100);
    const users = {};
    return h('div.page', adminTabs('audit'), h('h1', 'Audit log'), h('p.muted', 'Every admin change and every denied attempt (NFR-SE-07, AS-10).'),
      K.ui.table(['Time', 'User', 'Action', 'Result'], list.map(a => {
        if (!(a.userId in users)) { const u = a.userId ? K.app.auth.users.findById(a.userId) : null; users[a.userId] = u ? u.email : 'guest'; }
        return [K.ui.dateTime(a.time), users[a.userId], a.action, a.allowed ? badge('Allowed', 'green') : badge('Denied', 'red')];
      })));
  }

  function routes() {
    K.ui.route('/admin', AdminDashboardScreen);
    K.ui.route('/admin/reports', ReportsScreen);
    K.ui.route('/admin/settings', SettingsScreen);
    K.ui.route('/admin/audit', AuditLogScreen);
  }
  return { routes, adminTabs };
})();

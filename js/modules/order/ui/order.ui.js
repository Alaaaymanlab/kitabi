/* OrderModule / UI — OrderHistoryScreen, OrderDetailsScreen, OrderStatusWidget, ManageOrdersScreen
   (FR-31..34, FR-71, FR-72). */
window.K = window.K || {};
K.modules.order = K.modules.order || {};

K.modules.order.ui = (function () {
  const { h, money, toast, guard, badge } = K.ui;
  const colors = { Pending: 'grey', Confirmed: 'blue', Shipped: 'amber', Delivered: 'green', Cancelled: 'red' };
  const statusBadge = s => badge(s, colors[s]);

  /** FR-33: status with the date of every update */
  function OrderStatusWidget(o) {
    const steps = o.status === 'Cancelled' ? Object.keys(o.statusDates) : ['Pending', 'Confirmed', 'Shipped', 'Delivered'];
    return h('ol.timeline', steps.map(s => h('li' + (o.statusDates[s] ? '.done' : ''),
      h('strong', s), h('span.muted.small', o.statusDates[s] ? K.ui.dateTime(o.statusDates[s]) : 'waiting'))));
  }

  function itemsTable(o) {
    return K.ui.table(['Book', 'Type', 'Qty', 'Price at order', 'Total'], o.items.map(it => [
      h('a', { href: '#/book/' + it.bookId, dir: 'auto' }, it.title), it.kind === 'used' ? 'Used (' + it.condition + ')' : 'New',
      String(it.quantity), money(it.unitPrice), money(it.lineTotal)]));
  }
  function totals(o) {
    return h('div.totals',
      h('div.row-between', h('span', 'Subtotal'), h('span', money(o.subtotal))),
      o.discount ? h('div.row-between', h('span', 'Discount (' + o.couponCode + ')'), h('span', '− ' + money(o.discount))) : null,
      h('div.row-between', h('span', 'Delivery'), h('span', o.deliveryFee ? money(o.deliveryFee) : 'Free')),
      h('div.row-between.total', h('span', 'Total'), h('span', money(o.total))));
  }

  /** FR-31 */
  function OrderHistoryScreen() {
    if (!K.requireLogin('Customer')) return K.deniedView();
    const list = K.app.orders.history(K.session.token);
    return h('div.page', h('h1', 'My orders'),
      list.length ? K.ui.table(['Order', 'Date', 'Items', 'Total', 'Status', ''], list.map(o => [
        h('strong', o.number), K.ui.date(o.createdAt), String(o.items.reduce((n, i) => n + i.quantity, 0)), money(o.total), statusBadge(o.status),
        h('a.btn.small', { href: '#/orders/' + o.id }, 'Details')])) :
        K.ui.empty('You have no orders yet.', h('a.btn', { href: '#/books' }, 'Start shopping')));
  }

  /** FR-32, FR-33, FR-34 */
  function OrderDetailsScreen(params) {
    if (!K.requireLogin()) return null;
    const token = K.session.token;
    const o = K.app.orders.details(token, params.id);
    const isAdmin = K.session.isAdmin();
    return h('div.page',
      h('div.row-between', h('h1', 'Order ' + o.number), statusBadge(o.status)),
      h('div.with-side.right',
        h('div', h('div.card', h('h2', 'Books'), itemsTable(o), totals(o))),
        h('div',
          h('div.card', h('h2', 'Tracking'), OrderStatusWidget(o), o.cancelReason ? h('p.muted', 'Reason: ' + o.cancelReason) : null),
          h('div.card', h('h3', 'Delivery'), h('p', o.address.label + ': ' + o.address.street + ', ' + o.address.city), h('p.muted', o.address.phone),
            h('h3', 'Payment'), h('p', o.paymentMethod + ' — ' + o.paymentStatus)),
          !isAdmin && K.app.orders.canCancel(o) ? h('button.btn.danger.block', { onclick: () => K.ui.confirm('Cancel order', 'Cancel order ' + o.number + '? This cannot be undone.', () => guard(() => {
            K.app.orders.cancel(token, o.id); toast('Order cancelled.'); K.ui.render();
          }), 'Cancel order') }, 'Cancel order') : null,
          !isAdmin && !K.app.orders.canCancel(o) && o.status !== 'Cancelled' ? h('p.muted.small', 'Orders can be cancelled only before they are shipped.') : null,
          isAdmin ? h('a.btn.block', { href: '#/admin/orders' }, '← All orders') : h('a.btn.block', { href: '#/orders' }, '← My orders'))));
  }

  /** FR-71, FR-72 */
  function ManageOrdersScreen(params, query) {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const status = query.status || '';
    const list = K.app.orders.all(token, status);
    const tab = (v, label) => h('a.tab' + (status === v ? '.active' : ''), { href: '#/admin/orders' + (v ? '?status=' + v : '') }, label);
    return h('div.page', K.modules.admin.ui.adminTabs('orders'), h('h1', 'Orders'),
      h('div.tabs', tab('', 'All'), ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map(s => tab(s, s))),
      K.ui.table(['Order', 'Date', 'Customer', 'Total', 'Payment', 'Status', 'Update'], list.map(o => [
        h('a', { href: '#/orders/' + o.id }, h('strong', o.number)), K.ui.date(o.createdAt), o.customerName, money(o.total),
        h('span.small', o.paymentMethod, h('br'), h('span.muted', o.paymentStatus)), statusBadge(o.status),
        h('div.actions', (K.ORDER_FLOW[o.status] || []).map(next => h('button.btn.small' + (next === 'Cancelled' ? '.danger' : '.primary'), {
          onclick: () => K.ui.confirm('Update order ' + o.number, 'Change status from ' + o.status + ' to ' + next + '?', () => guard(() => {
            K.app.orders.adminUpdateStatus(token, o.id, next); toast('Order ' + o.number + ' is now ' + next + '.', 'ok'); K.ui.render();
          }), next) }, next === 'Cancelled' ? 'Cancel' : 'Mark ' + next)))])));
  }

  function routes() {
    K.ui.route('/orders', OrderHistoryScreen);
    K.ui.route('/orders/:id', OrderDetailsScreen);
    K.ui.route('/admin/orders', ManageOrdersScreen);
  }
  return { routes };
})();

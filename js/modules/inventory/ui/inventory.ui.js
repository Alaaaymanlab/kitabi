/* InventoryModule / UI — StockManagementScreen, RestockFormWidget, LowStockAlertWidget (FR-66..70). */
window.K = window.K || {};
K.modules.inventory = K.modules.inventory || {};

K.modules.inventory.ui = (function () {
  const { h, money, toast, guard, field, formData, clearErrors, select } = K.ui;

  function LowStockAlertWidget() {
    const low = K.app.inventory.lowStock();
    const t = K.app.settings.get().lowStockThreshold;
    return h('div.card' + (low.length ? '.warn' : ''),
      h('h2', '⚠ Low stock (' + t + ' copies or fewer)'),
      low.length ? h('ul.plain', low.map(s => h('li.row-between', h('a', { href: '#/admin/stock/' + s.bookId, dir: 'auto' }, s.title), h('span', s.saleCopies + ' left')))) : h('p.muted', 'All books have enough stock.'));
  }

  function RestockFormWidget(bookId, onDone) {
    const form = h('form', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => { K.app.inventory.restock(K.session.token, bookId, v.quantity, v.type, v.note); toast('Restock recorded.', 'ok'); onDone(); }, form);
    } },
      h('div.grid3',
        field('Copies received', h('input', { name: 'quantity', type: 'number', min: 1 })),
        field('For', select('type', [{ value: 'sale', label: 'Sale' }, { value: 'rental', label: 'Rental' }], 'sale')),
        field('Note', h('input', { name: 'note', placeholder: 'Supplier, invoice…' }))),
      h('button.btn.primary', { type: 'submit' }, 'Record restock'));
    return form;
  }

  function StockManagementScreen(params) {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const b = K.app.catalog.details(params.id, token);
    const s = K.app.inventory.getStock(b.id);
    const prices = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(prices);
      const v = formData(prices);
      guard(() => { K.app.inventory.updatePrices(token, b.id, v.salePrice, v.rentalPrice); toast('Prices updated.', 'ok'); K.ui.render(); }, prices);
    } }, h('h2', 'Prices'),
      h('div.grid2', field('Sale price (EGP)', h('input', { name: 'salePrice', type: 'number', min: 1, value: s.salePrice })),
        field('Rental price, 7 days (EGP)', h('input', { name: 'rentalPrice', type: 'number', min: 1, value: s.rentalPrice }))),
      h('button.btn.primary', { type: 'submit' }, 'Save prices'));
    const copies = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(copies);
      const v = formData(copies);
      guard(() => { K.app.inventory.updateCopies(token, b.id, v.saleCopies, v.rentalCopies); toast('Stock updated.', 'ok'); K.ui.render(); }, copies);
    } }, h('h2', 'Copies in stock'),
      h('div.grid2', field('For sale', h('input', { name: 'saleCopies', type: 'number', min: 0, value: s.saleCopies })),
        field('For rent', h('input', { name: 'rentalCopies', type: 'number', min: 0, value: s.rentalCopies }))),
      h('p.muted.small', 'Available now: ' + b.saleAvailable + ' for sale, ' + b.rentalAvailable + ' for rent (copies held during checkout are not counted).'),
      h('button.btn.primary', { type: 'submit' }, 'Save copies'));
    const history = K.app.inventory.movements(token, b.id);
    return h('div.page', K.modules.admin.ui.adminTabs('books'),
      h('div.row-between', h('h1', { dir: 'auto' }, 'Stock: ' + b.title), h('a.btn', { href: '#/book/' + b.id }, 'View book')),
      h('div.grid2.top', prices, copies),
      h('div.card', h('h2', 'Record a restock'), RestockFormWidget(b.id, () => K.ui.render())),
      h('div.card', h('h2', 'Stock movement history'),
        K.ui.table(['Date', 'Movement', 'Quantity', 'Note'], history.map(m => [K.ui.dateTime(m.date), m.type, (m.quantity > 0 ? '+' : '') + m.quantity, m.note || '—']))));
  }

  function routes() { K.ui.route('/admin/stock/:id', StockManagementScreen); }
  return { routes, LowStockAlertWidget };
})();

/* RentalModule / UI — RentalOptionsWidget, MyRentalsScreen, ManageRentalsScreen (FR-36..40, FR-73). */
window.K = window.K || {};
K.modules.rental = K.modules.rental || {};

K.modules.rental.ui = (function () {
  const { h, money, toast, guard, select, badge, field, formData } = K.ui;

  const stateBadge = s => badge(s, { Active: 'blue', Overdue: 'red', Returned: 'green', Cancelled: 'grey' }[s]);

  /** shown on the book details page (Figure 2.8) */
  function RentalOptionsWidget(book) {
    const periods = K.app.rentals.periods();
    const box = h('div.card', h('h3', 'Rent this book'));
    if (book.rentalAvailable === 0) { box.append(h('p.err-text', 'No rental copy is available now.')); return box; }
    const fee = h('strong');
    const daysSel = select('days', periods.map(d => ({ value: d, label: d + ' days' })), periods[0], { 'aria-label': 'Rental period' });
    const paint = () => { fee.textContent = money(K.app.rentals.feeFor(book.id, Number(daysSel.value))); };
    daysSel.onchange = paint; paint();
    box.append(h('p.muted', book.rentalAvailable + ' rental cop' + (book.rentalAvailable === 1 ? 'y' : 'ies') + ' available · late fee ' + K.app.settings.get().lateFeePerDay + ' EGP per day'),
      h('div.qty-row', daysSel, fee));
    if (K.session.isAdmin()) return box;
    box.append(h('button.btn.block', { onclick: () => {
      const u = K.session.user();
      if (!u) { toast('Log in to rent books.'); K.ui.go('/login?next=' + encodeURIComponent('/book/' + book.id)); return; }
      const token = K.session.token;
      const addresses = K.app.account.listAddresses(token);
      if (!addresses.length) { toast('Add a delivery address first.'); K.ui.go('/account'); return; }
      const days = Number(daysSel.value);
      const form = h('form', { onsubmit: e => e.preventDefault() },
        h('p', { dir: 'auto' }, h('strong', book.title), ' for ' + days + ' days: ', h('strong', money(K.app.rentals.feeFor(book.id, days)))),
        field('Deliver to', select('addressId', addresses.map(a => ({ value: a.id, label: a.label + ' — ' + a.street + ', ' + a.city })), addresses[0].id)),
        h('p.muted', 'The rental fee is paid in cash when the book is delivered. Return it by the due date to avoid the late fee.'));
      K.ui.modal('Confirm rental', form, [{ label: 'Cancel', onClick: () => {} }, { label: 'Rent now', kind: 'primary', onClick: () => {
        let ok = false;
        guard(() => {
          const r = K.app.rentals.rent(token, { bookId: book.id, title: book.title, days, addressId: formData(form).addressId });
          toast('Rented until ' + K.ui.date(r.dueDate) + '.', 'ok'); ok = true; K.ui.go('/rentals');
        }, form);
        return ok;
      } }]);
    } }, 'Rent'));
    return box;
  }

  /** FR-37 */
  function MyRentalsScreen() {
    if (!K.requireLogin('Customer')) return K.deniedView();
    const list = K.app.rentals.mine(K.session.token);
    K.shell.update('/rentals');
    return h('div.page', h('h1', 'My rentals'),
      list.length ? K.ui.table(['Book', 'Period', 'Rented on', 'Due date', 'Status', 'Fee', 'Late fee'], list.map(r => [
        h('a', { href: '#/book/' + r.bookId, dir: 'auto' }, r.title), r.days + ' days', K.ui.date(r.startDate), K.ui.date(r.dueDate),
        h('span', stateBadge(r.state), r.state === 'Active' ? h('span.muted.small', ' ' + Math.max(0, r.daysLeft) + ' day(s) left') : r.state === 'Overdue' ? h('span.err-text.small', ' ' + r.daysLate + ' day(s) late') : null),
        money(r.price), r.lateFee ? h('span.err-text', money(r.lateFee)) : '—'])) :
        K.ui.empty('You have not rented any books yet.', h('a.btn', { href: '#/books' }, 'Find a book to rent')));
  }

  /** FR-73 + FR-40 */
  function ManageRentalsScreen(params, query) {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const filter = query.state || 'all';
    const list = K.app.rentals.adminList(token, filter);
    const tab = (v, label) => h('a.tab' + (filter === v ? '.active' : ''), { href: '#/admin/rentals?state=' + v }, label);
    return h('div.page', K.modules.admin.ui.adminTabs('rentals'), h('h1', 'Rentals'),
      h('div.tabs', tab('all', 'All'), tab('Active', 'Active'), tab('Overdue', 'Overdue'), tab('Returned', 'Returned')),
      K.ui.table(['Book', 'Customer', 'Rented on', 'Due', 'Status', 'Late fee', ''], list.map(r => [
        h('span', { dir: 'auto' }, r.title), r.customerName, K.ui.date(r.startDate), K.ui.date(r.dueDate), stateBadge(r.state),
        r.lateFee ? money(r.lateFee) : '—',
        r.status === 'Active' ? h('button.btn.small.primary', { onclick: () => K.ui.confirm('Record return', 'Record that "' + r.title + '" was returned' + (r.lateFee ? ' with a late fee of ' + money(r.lateFee) : '') + '?', () => guard(() => { K.app.rentals.recordReturn(token, r.id); toast('Return recorded.', 'ok'); K.ui.render(); }), 'Record return') }, 'Record return') : ''])));
  }

  function routes() {
    K.ui.route('/rentals', MyRentalsScreen);
    K.ui.route('/admin/rentals', ManageRentalsScreen);
  }
  return { routes, RentalOptionsWidget };
})();

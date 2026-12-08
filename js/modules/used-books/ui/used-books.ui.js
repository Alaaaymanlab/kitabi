/* UsedBooksModule / UI — SellUsedBookScreen, ListingFormWidget, MyListingsScreen, ListingApprovalScreen
   (FR-41..44). */
window.K = window.K || {};
K.modules.usedBooks = K.modules.usedBooks || {};

K.modules.usedBooks.ui = (function () {
  const { h, money, toast, guard, go, field, formData, clearErrors, select, badge } = K.ui;
  const colors = { Pending: 'grey', Approved: 'green', Rejected: 'red', Sold: 'blue', Reserved: 'amber' };

  function ListingFormWidget() {
    const photos = [];
    const thumbs = h('div.thumbs');
    const drawThumbs = () => { thumbs.innerHTML = ''; photos.forEach((p, i) => thumbs.appendChild(h('div.thumb-wrap', h('img.thumb', { src: p, alt: 'Photo ' + (i + 1) }),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Remove photo', onclick: () => { photos.splice(i, 1); drawThumbs(); } }, '✕')))); };
    const form = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form); v.photos = photos.slice();
      guard(() => { K.app.usedBooks.submit(K.session.token, v); toast('Listing submitted. The admin will review it.', 'ok'); go('/my-listings'); }, form);
    } },
      h('h1', 'Sell a used book'),
      h('p.muted', 'Tell us about your book. After the admin approves it, it appears in the catalog next to new copies of the same title.'),
      h('div.grid2',
        field('Book title', h('input', { name: 'title', dir: 'auto' })),
        field('Author', h('input', { name: 'author', dir: 'auto' }))),
      h('div.grid2',
        field('Condition', select('condition', [{ value: '', label: 'Choose…' }].concat(K.LISTING_CONDITIONS.map(c => ({ value: c, label: c }))), '')),
        field('Asking price (EGP)', h('input', { name: 'askingPrice', type: 'number', min: 10 }))),
      field('Notes (optional)', h('textarea', { name: 'notes', rows: 2, dir: 'auto', placeholder: 'Any marks, missing pages…' })),
      field('Photos (1 to 3)', h('input', { type: 'file', name: 'photos', accept: 'image/*', multiple: true, onchange: e => {
        Array.prototype.slice.call(e.target.files, 0, 3 - photos.length).forEach(f => K.ui.readImage(f, 500).then(d => { photos.push(d); drawThumbs(); }).catch(err => toast(err.message, 'error')));
        e.target.value = '';
      } })),
      thumbs,
      h('button.btn.primary', { type: 'submit' }, 'Submit for approval'));
    return form;
  }

  function SellUsedBookScreen() {
    const u = K.session.user();
    if (!u) { toast('Log in to sell a used book.'); go('/login?next=/sell'); return null; }
    if (u.role !== 'Customer') return K.deniedView();
    return h('div.page.narrow-wide', ListingFormWidget());
  }

  /** FR-44 */
  function MyListingsScreen() {
    if (!K.requireLogin('Customer')) return K.deniedView();
    const list = K.app.usedBooks.mine(K.session.token);
    return h('div.page', h('div.row-between', h('h1', 'My used-book listings'), h('a.btn.primary', { href: '#/sell' }, '+ Sell another book')),
      list.length ? K.ui.table(['Photo', 'Title', 'Condition', 'Price', 'Submitted', 'Status'], list.map(l => [
        h('img.thumb', { src: l.photos[0], alt: '' }), h('span', { dir: 'auto' }, l.title), l.condition, money(l.askingPrice), K.ui.date(l.createdAt),
        h('span', badge(l.status === 'Reserved' ? 'Approved' : l.status, colors[l.status]), l.status === 'Rejected' ? h('div.err-text.small', l.reason) : null)])) :
        K.ui.empty('You have not listed any books.', h('a.btn', { href: '#/sell' }, 'Sell a book')));
  }

  /** FR-42, FR-43 */
  function ListingApprovalScreen(params, query) {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const show = query.show || 'Pending';
    const list = K.app.usedBooks.all(token).filter(l => show === 'all' || l.status === show);
    const tab = (v, label) => h('a.tab' + (show === v ? '.active' : ''), { href: '#/admin/listings?show=' + v }, label);
    return h('div.page', K.modules.admin.ui.adminTabs('listings'), h('h1', 'Used-book listings'),
      h('div.tabs', tab('Pending', 'Waiting for review'), tab('Approved', 'Approved'), tab('Rejected', 'Rejected'), tab('Sold', 'Sold'), tab('all', 'All')),
      list.length ? h('div.list', list.map(l => h('div.list-row',
        h('div.thumbs', l.photos.map(p => h('img.thumb', { src: p, alt: 'Photo' }))),
        h('div.grow', h('strong', { dir: 'auto' }, l.title), h('div.muted', { dir: 'auto' }, l.author),
          h('div', badge(l.condition, 'amber'), ' ', money(l.askingPrice), ' · seller: ' + l.sellerName + ' · ' + K.ui.date(l.createdAt)),
          l.notes ? h('div.small', { dir: 'auto' }, l.notes) : null,
          l.reason ? h('div.err-text.small', 'Reason: ' + l.reason) : null),
        l.status === 'Pending' ? h('div.actions',
          h('button.btn.small.primary', { onclick: () => guard(() => { K.app.usedBooks.decide(token, l.id, 'approve'); toast('Listing approved.', 'ok'); K.ui.render(); }) }, 'Approve'),
          h('button.btn.small.danger', { onclick: () => {
            const f = h('form', field('Reason for rejecting', h('textarea', { name: 'reason', rows: 3 })));
            K.ui.modal('Reject listing', f, [{ label: 'Cancel', onClick: () => {} }, { label: 'Reject', kind: 'danger', onClick: () => {
              let ok = false; clearErrors(f);
              guard(() => { K.app.usedBooks.decide(token, l.id, 'reject', formData(f).reason); ok = true; toast('Listing rejected.'); K.ui.render(); }, f);
              return ok;
            } }]);
          } }, 'Reject')) : badge(l.status, colors[l.status])))) : K.ui.empty('Nothing here.'));
  }

  function routes() {
    K.ui.route('/sell', SellUsedBookScreen);
    K.ui.route('/my-listings', MyListingsScreen);
    K.ui.route('/admin/listings', ListingApprovalScreen);
  }
  return { routes };
})();

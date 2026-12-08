/* CatalogModule / UI — HomeScreen, BookSearchScreen, BookDetailsScreen, BookCardWidget,
   FilterSidebarWidget and ManageBooksScreen (admin: books, categories, authors). */
window.K = window.K || {};
K.modules.catalog = K.modules.catalog || {};

K.modules.catalog.ui = (function () {
  const { h, money, field, formData, toast, guard, go, clearErrors, select, badge } = K.ui;

  function BookCardWidget(b) {
    const out = b.saleAvailable === 0;
    return h('a.book-card', { href: '#/book/' + b.id },
      h('div.cover-wrap', K.ui.cover(b.cover, b.title, b.author, b.id), out ? h('span.ribbon', 'Out of stock') : null),
      h('div.book-info',
        h('h3', { dir: 'auto' }, b.title),
        h('div.muted', { dir: 'auto' }, b.author),
        h('div.row-between', h('strong', money(b.salePrice)), b.ratingCount ? K.ui.stars(b.rating, b.ratingCount) : h('span.muted.small', 'No reviews')),
        h('div.tags',
          b.rentalAvailable > 0 ? badge('Rent from ' + money(b.rentalPrice), 'blue') : null,
          b.usedCount ? badge(b.usedCount + ' used from ' + money(b.usedFrom), 'amber') : null)));
  }

  function HomeScreen() {
    const cats = K.app.catalog.listCategories().filter(c => c.count > 0);
    const all = K.app.catalog.search({ sort: 'rating' });
    const arabic = all.filter(b => b.language === 'Arabic').slice(0, 6);
    const english = all.filter(b => b.language === 'English').slice(0, 6);
    return h('div.page',
      h('section.hero',
        h('div', h('h1', 'Buy, rent or sell books'), h('p', 'New books, used copies at lower prices, and rentals for 7, 14 or 30 days.'),
          h('div.hero-actions', h('a.btn.primary', { href: '#/books' }, 'Browse all books'), h('a.btn', { href: '#/sell' }, 'Sell a used book'))),
        h('div.hero-art', '📖')),
      h('h2', 'Browse by category'),
      h('div.chips', cats.map(c => h('a.chip.i18n', { href: '#/books?categoryId=' + c.id, dir: 'auto' }, c.name, h('span.muted', ' ' + c.count)))),
      h('div.row-between', h('h2', 'Arabic books'), h('a', { href: '#/books?language=Arabic' }, 'See all →')),
      h('div.grid-books', arabic.map(BookCardWidget)),
      h('div.row-between', h('h2', 'English books'), h('a', { href: '#/books?language=English' }, 'See all →')),
      h('div.grid-books', english.map(BookCardWidget)));
  }

  /** FilterSidebarWidget — FR-04 (category), FR-05 (price), FR-06 (condition) */
  function FilterSidebarWidget(query) {
    const cats = K.app.catalog.listCategories();
    const form = h('form.filters.card', { onsubmit: e => {
      e.preventDefault();
      const v = formData(form);
      if (query.q) v.q = query.q;
      const qs = Object.keys(v).filter(k => v[k] !== '').map(k => k + '=' + encodeURIComponent(v[k])).join('&');
      go('/books' + (qs ? '?' + qs : ''));
    } },
      h('h3', 'Filters'),
      field('Category', select('categoryId', [{ value: '', label: 'All categories' }].concat(cats.map(c => ({ value: c.id, label: c.name + ' (' + c.count + ')' }))), query.categoryId)),
      field('Language', select('language', [{ value: '', label: 'Arabic and English' }, { value: 'Arabic', label: 'Arabic' }, { value: 'English', label: 'English' }], query.language)),
      field('Condition', select('condition', [{ value: '', label: 'New or used' }, { value: 'new', label: 'New' }, { value: 'used', label: 'Used copies' }], query.condition)),
      h('div.grid2',
        field('Min price', h('input', { name: 'minPrice', type: 'number', min: 0, value: query.minPrice || '' })),
        field('Max price', h('input', { name: 'maxPrice', type: 'number', min: 0, value: query.maxPrice || '' }))),
      field('Sort by', select('sort', [{ value: 'title', label: 'Title' }, { value: 'priceAsc', label: 'Price: low to high' }, { value: 'priceDesc', label: 'Price: high to low' }, { value: 'rating', label: 'Rating' }, { value: 'newest', label: 'Newest' }], query.sort)),
      h('button.btn.primary.block', { type: 'submit' }, 'Apply filters'),
      h('a.btn.block', { href: '#/books' }, 'Clear'));
    return form;
  }

  /** FR-01..06 */
  function BookSearchScreen(params, query) {
    const t0 = performance.now();
    const list = K.app.catalog.search(query);
    const ms = Math.round(performance.now() - t0);
    const title = query.q ? 'Results for "' + query.q + '"' : 'All books';
    return h('div.page.with-side',
      FilterSidebarWidget(query),
      h('div',
        h('div.row-between', h('h1', title), h('span.muted', list.length + ' book(s) · ' + ms + ' ms')),
        list.length ? h('div.grid-books', list.map(BookCardWidget)) : K.ui.empty('No books match your search. Try another word or clear the filters.', h('a.btn', { href: '#/books' }, 'Clear filters'))));
  }

  /** FR-07 + sale, rental, used copies, wishlist and reviews */
  function BookDetailsScreen(params) {
    const token = K.session.token;
    const b = K.app.catalog.details(params.id, token);
    const isAdmin = K.session.isAdmin();
    const used = K.app.usedBooks.approvedForTitle(b.title);
    let qty = 1;
    const addToCart = () => guard(() => {
      K.app.cart.add(token, { kind: 'sale', bookId: b.id, quantity: qty, title: b.title, author: b.author, cover: b.cover });
      toast('Added to cart.', 'ok'); K.shell.update('/book');
    });
    const saleBox = h('div.card.buy-box',
      h('div.price', money(b.salePrice)),
      b.saleAvailable > 0 ? h('div.ok-text', '✓ In stock (' + b.saleAvailable + ' available)') : h('div.err-text', 'Out of stock'),
      isAdmin ? h('p.muted', 'You are logged in as admin.') : (b.saleAvailable > 0 ? h('div.qty-row',
        h('input.qty', { type: 'number', min: 1, max: b.saleAvailable, value: 1, 'aria-label': 'Quantity', oninput: e => { qty = parseInt(e.target.value, 10) || 1; } }),
        h('button.btn.primary', { onclick: addToCart }, 'Add to cart')) : null),
      !isAdmin ? K.modules.wishlist.ui.WishlistButtonWidget(b) : null);
    const rentBox = K.modules.rental.ui.RentalOptionsWidget(b);
    const usedBox = h('div.card',
      h('h3', 'Used copies'),
      used.length ? used.map(l => h('div.used-row',
        h('img.thumb', { src: l.photos[0], alt: 'Photo of the used copy' }),
        h('div', h('strong', money(l.askingPrice)), ' · ', badge(l.condition, 'amber'), l.notes ? h('div.muted.small', l.notes) : null),
        !isAdmin ? h('button.btn.small', { onclick: () => guard(() => {
          K.app.cart.add(token, { kind: 'used', bookId: b.id, listingId: l.id, quantity: 1, title: b.title, author: b.author, cover: b.cover, condition: l.condition });
          toast('Used copy added to cart.', 'ok'); K.shell.update('/book');
        }) }, 'Add to cart') : null)) : h('p.muted', 'No used copies right now. ', h('a', { href: '#/sell' }, 'Sell yours')));
    return h('div.page',
      b.hidden ? h('div.alert', 'This book is hidden from customers.') : null,
      h('div.details',
        h('div.details-cover', K.ui.cover(b.cover, b.title, b.author, b.id, 'big')),
        h('div.details-main',
          h('h1', { dir: 'auto' }, b.title),
          h('p.lead', { dir: 'auto' }, 'by ', h('a', { href: '#/books?q=' + encodeURIComponent(b.author) }, b.author)),
          h('div.meta', K.ui.stars(b.rating, b.ratingCount), ' · ', h('a.i18n', { href: '#/books?categoryId=' + b.categoryId, dir: 'auto' }, b.category), ' · ', b.language, b.year ? ' · ' + b.year : '', b.isbn ? ' · ISBN ' + b.isbn : ''),
          h('p.description', { dir: 'auto' }, b.description),
          isAdmin ? h('div.actions', h('a.btn', { href: '#/admin/books/' + b.id + '/edit' }, 'Edit book'), h('a.btn', { href: '#/admin/stock/' + b.id }, 'Stock')) : null),
        h('div.details-side', saleBox, rentBox, usedBox)),
      K.modules.review.ui.ReviewSection(b));
  }

  /* ------------------------------ admin ------------------------------ */
  function adminOnly() { return K.requireLogin('Admin'); }

  /** FR-57..59 */
  function ManageBooksScreen(params, query) {
    if (!adminOnly()) return K.deniedView();
    const token = K.session.token;
    const list = K.app.catalog.adminList(token, query.q);
    return h('div.page', K.modules.admin.ui.adminTabs('books'),
      h('div.row-between', h('h1', 'Books'), h('a.btn.primary', { href: '#/admin/books/new' }, '+ Add book')),
      h('form.inline', { onsubmit: e => { e.preventDefault(); go('/admin/books?q=' + encodeURIComponent(e.target.q.value)); } },
        h('input', { name: 'q', placeholder: 'Filter by title', value: query.q || '' }), h('button.btn', 'Filter')),
      K.ui.table(['', 'Title', 'Author', 'Sale price', 'Rental (7 days)', 'For sale', 'For rent', 'Status', ''], list.map(b => [
        K.ui.cover(b.cover, b.title, b.author, b.id, 'mini'),
        h('a', { href: '#/book/' + b.id, dir: 'auto' }, b.title), h('span', { dir: 'auto' }, b.author), money(b.salePrice), money(b.rentalPrice),
        String(b.saleAvailable), String(b.rentalAvailable),
        b.hidden ? badge('Hidden', 'grey') : badge('Visible', 'green'),
        h('div.actions',
          h('a.btn.small', { href: '#/admin/books/' + b.id + '/edit' }, 'Edit'),
          h('a.btn.small', { href: '#/admin/stock/' + b.id }, 'Stock'),
          h('button.btn.small', { onclick: () => guard(() => { K.app.catalog.setHidden(token, b.id, !b.hidden); toast(b.hidden ? 'Book is visible again.' : 'Book hidden.'); K.ui.render(); }) }, b.hidden ? 'Show' : 'Hide'))])));
  }

  function BookFormScreen(params) {
    if (!adminOnly()) return K.deniedView();
    const token = K.session.token;
    const editing = !!params.id;
    const b = editing ? K.app.catalog.details(params.id, token) : { language: 'Arabic' };
    let coverData = '';
    const authors = K.app.catalog.listAuthors(), cats = K.app.catalog.listCategories();
    const preview = h('div.cover-preview', K.ui.cover(b.cover, b.title || 'New book', b.author || '', b.id || 0));
    const form = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form); if (coverData) v.cover = coverData;
      guard(() => {
        if (editing) { K.app.catalog.editBook(token, b.id, v); K.app.inventory.updatePrices(token, b.id, v.salePrice, v.rentalPrice); toast('Book saved.', 'ok'); go('/admin/books'); }
        else { const nb = K.app.catalog.addBook(token, v); toast('Book added.', 'ok'); go('/book/' + nb.id); }
      }, form);
    } },
      h('h1', editing ? 'Edit book' : 'Add a book'),
      h('div.form-with-cover', preview, h('div',
        field('Title', h('input', { name: 'title', value: b.title || '', dir: 'auto' })),
        h('div.grid2',
          field('Author', select('authorId', [{ value: '', label: 'Choose…' }].concat(authors.map(a => ({ value: a.id, label: a.name }))), b.authorId), h('a', { href: '#/admin/authors' }, 'Manage authors')),
          field('Category', select('categoryId', [{ value: '', label: 'Choose…' }].concat(cats.map(c => ({ value: c.id, label: c.name }))), b.categoryId), h('a', { href: '#/admin/categories' }, 'Manage categories'))),
        h('div.grid3',
          field('Language', select('language', [{ value: 'Arabic', label: 'Arabic' }, { value: 'English', label: 'English' }], b.language)),
          field('Year', h('input', { name: 'year', type: 'number', value: b.year || '' })),
          field('ISBN', h('input', { name: 'isbn', value: b.isbn || '' }))),
        field('Description', h('textarea', { name: 'description', rows: 4, dir: 'auto', value: b.description || '' })),
        h('div.grid2',
          field('Sale price (EGP)', h('input', { name: 'salePrice', type: 'number', min: 1, value: b.salePrice || '' })),
          field('Rental price for 7 days (EGP)', h('input', { name: 'rentalPrice', type: 'number', min: 1, value: b.rentalPrice || '' }))),
        editing ? h('p.muted', 'Change the number of copies from the Stock page.') : h('div.grid2',
          field('Copies for sale', h('input', { name: 'saleCopies', type: 'number', min: 0, value: 5 })),
          field('Copies for rent', h('input', { name: 'rentalCopies', type: 'number', min: 0, value: 2 }))),
        field('Cover image', h('input', { type: 'file', accept: 'image/*', onchange: e => {
          K.ui.readImage(e.target.files[0], 500).then(d => { coverData = d; preview.innerHTML = ''; preview.appendChild(h('img.cover.big', { src: d, alt: 'Cover preview' })); })
            .catch(err => toast(err.message, 'error'));
        } }), 'Optional. Or copy the image to assets/covers/ and keep its path.'),
        h('div.actions', h('button.btn.primary', { type: 'submit' }, editing ? 'Save book' : 'Add book'), h('a.btn', { href: '#/admin/books' }, 'Cancel')))));
    return h('div.page', K.modules.admin.ui.adminTabs('books'), form);
  }

  /** shared screen for categories (FR-60..62) and authors (FR-63..65) */
  function NamedListScreen(kind) {
    return function () {
      if (!adminOnly()) return K.deniedView();
      const token = K.session.token;
      const isCat = kind === 'categories';
      const rows = isCat ? K.app.catalog.listCategories() : K.app.catalog.listAuthors();
      const save = (id, form) => { clearErrors(form); const v = formData(form);
        guard(() => { if (isCat) K.app.catalog.saveCategory(token, id, v.name, v.language); else K.app.catalog.saveAuthor(token, id, v.name); toast('Saved.', 'ok'); K.ui.render(); }, form); };
      const addForm = h('form.inline.card', { onsubmit: e => { e.preventDefault(); save(null, addForm); } },
        field(isCat ? 'New category' : 'New author', h('input', { name: 'name', dir: 'auto' })),
        isCat ? field('Language', select('language', [{ value: 'Arabic', label: 'Arabic' }, { value: 'English', label: 'English' }], 'Arabic')) : null,
        h('button.btn.primary', { type: 'submit' }, 'Add'));
      return h('div.page', K.modules.admin.ui.adminTabs(kind), h('h1', isCat ? 'Categories' : 'Authors'), addForm,
        K.ui.table(isCat ? ['Name', 'Language', 'Books', ''] : ['Name', ''], rows.map(r => {
          const edit = () => {
            const f = h('form', { onsubmit: e => { e.preventDefault(); save(r.id, f); } },
              field('Name', h('input', { name: 'name', value: r.name, dir: 'auto' })),
              isCat ? field('Language', select('language', [{ value: 'Arabic', label: 'Arabic' }, { value: 'English', label: 'English' }], r.language)) : null,
              h('button.btn.primary', { type: 'submit' }, 'Save'));
            K.ui.modal('Edit', f);
          };
          const del = () => K.ui.confirm('Delete', 'Delete "' + r.name + '"?', () => guard(() => {
            if (isCat) K.app.catalog.deleteCategory(token, r.id); else K.app.catalog.deleteAuthor(token, r.id);
            toast('Deleted.'); K.ui.render();
          }), 'Delete');
          const actions = h('div.actions', h('button.btn.small', { onclick: edit }, 'Edit'), h('button.btn.small.danger', { onclick: del }, 'Delete'));
          return isCat ? [h('span', { dir: 'auto' }, r.name), r.language || '', String(r.count), actions] : [h('span', { dir: 'auto' }, r.name), actions];
        })));
    };
  }

  function routes() {
    K.ui.route('/', HomeScreen);
    K.ui.route('/books', BookSearchScreen);
    K.ui.route('/book/:id', BookDetailsScreen);
    K.ui.route('/admin/books', ManageBooksScreen);
    K.ui.route('/admin/books/new', BookFormScreen);
    K.ui.route('/admin/books/:id/edit', BookFormScreen);
    K.ui.route('/admin/categories', NamedListScreen('categories'));
    K.ui.route('/admin/authors', NamedListScreen('authors'));
  }
  return { routes, BookCardWidget };
})();

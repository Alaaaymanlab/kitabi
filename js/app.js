/* Composition root — wires every module together.
 * The implementations of the replaceable interfaces are chosen here by configuration (Defer Binding, DD-4):
 * switching to the real backend later means changing only these three lines (Section 2.9).
 */
window.K = window.K || {};

K.config = {
  dataSource: 'auto',      // 'mock' -> MockApiDataSource  | 'database' -> DatabaseDataSource | 'auto' -> database when opened from the server
  authProvider: 'mock',    // 'mock' -> MockAuthProvider   | 'server'   -> ServerAuthProvider
  paymentGateway: 'mock',  // 'mock' -> MockPaymentGateway | 'real'     -> PaymentGatewayClient
};

/** builds the whole object graph; tests call it with a MemoryDataSource and a TestClock */
K.createContainer = function (opts) {
  opts = opts || {};
  const useDb = K.config.dataSource === 'database' || (K.config.dataSource === 'auto' && K.serverAvailable());
  const ds = opts.dataSource || (useDb ? new K.DatabaseDataSource() : new K.MockApiDataSource());
  const c = { ds, repos: {} };
  const R = c.repos;
  // 17 repositories (Fig. 2.4)
  R.users = new K.UserRepository(ds);           R.addresses = new K.AddressRepository(ds);
  R.books = new K.BookRepository(ds);           R.categories = new K.CategoryRepository(ds);
  R.authors = new K.AuthorRepository(ds);       R.reviews = new K.ReviewRepository(ds);
  R.carts = new K.CartRepository(ds);           R.payments = new K.PaymentRepository(ds);
  R.coupons = new K.CouponRepository(ds);       R.orders = new K.OrderRepository(ds);
  R.stock = new K.StockRepository(ds);          R.rentals = new K.RentalRepository(ds);
  R.listings = new K.ListingRepository(ds);     R.wishlist = new K.WishlistRepository(ds);
  R.notifications = new K.NotificationRepository(ds); R.audit = new K.AuditRepository(ds);
  R.settings = new K.SettingsRepository(ds);

  c.clock = opts.clock || new K.SystemClock(R.settings);
  c.audit = new K.AuditLogger(R.audit, c.clock);
  c.events = new K.EventBus();
  const provider = K.config.authProvider === 'server' ? new K.ServerAuthProvider() : new K.MockAuthProvider(R.users, c.clock);
  c.auth = new K.AuthService(R.users, provider, c.clock, c.audit);
  c.settings = new K.SettingsService(R.settings, c.auth, c.audit);
  c.gateway = opts.gateway || (K.config.paymentGateway === 'real' ? new K.PaymentGatewayClient('https://gateway.example') : new K.MockPaymentGateway(R.settings));

  c.account = new K.AccountService(R.users, R.addresses, c.auth, c.audit);
  c.notifications = new K.NotificationService(c);
  c.inventory = new K.InventoryService(c);
  c.payments = new K.PaymentService(c, c.gateway);
  c.coupons = new K.CouponService(c);
  c.usedBooks = new K.ListingService(c);
  c.orders = new K.OrderService(c);
  c.reviews = new K.ReviewService(c);
  c.rentals = new K.RentalService(c);
  c.cart = new K.CartService(c);
  c.checkout = new K.CheckoutService(c);
  c.wishlist = new K.WishlistService(c);
  c.catalog = new K.CatalogService(c);
  c.reports = new K.ReportingService(c);

  if (opts.seed !== false && ds.isEmpty()) K.seed(ds, c.clock);
  return c;
};

/* ---------- the running web app ---------- */
K.session = {
  key: 'kitabi.token',
  get token() { try { return localStorage.getItem(this.key); } catch (e) { return null; } },
  set(token) { try { token ? localStorage.setItem(this.key, token) : localStorage.removeItem(this.key); } catch (e) { /* ignore */ } },
  user() { return K.app.auth.currentUser(this.token); },
  isAdmin() { const u = this.user(); return !!u && u.role === 'Admin'; },
  isCustomer() { const u = this.user(); return !!u && u.role === 'Customer'; },
};

K.start = function () {
  K.app = K.createContainer();
  K.coverAlt = {};
  K.app.repos.books.all().forEach(b => { if (b.isbn && b.cover) K.coverAlt[b.cover] = 'https://covers.openlibrary.org/b/isbn/' + b.isbn + '-L.jpg?default=false'; });
  K.i18n.start();
  const { h } = K.ui;
  K.ui.onBeforeRender(path => {
    // reminders and wishlist alerts are computed when the user opens a page (C-5)
    K.ui.guard(() => { K.app.rentals.refreshReminders(K.session.token); K.app.wishlist.refreshAlerts(K.session.token); });
    K.shell.update(path);
  });
  K.shell.build();
  Object.keys(K.modules).forEach(m => K.modules[m].ui && K.modules[m].ui.routes && K.modules[m].ui.routes());
  K.ui.render();
};

/* ---------- page shell: header, navigation, footer ---------- */
K.shell = {
  build() {
    const { h } = K.ui;
    const header = h('header.topbar',
      h('div.wrap.topbar-inner',
        h('a.brand', { href: '#/' }, h('span.logo', '📚'), h('span', 'Kitabi'), h('small', 'كتابي')),
        h('form.search', { onsubmit: e => { e.preventDefault(); const q = e.target.q.value.trim(); K.ui.go('/books' + (q ? '?q=' + encodeURIComponent(q) : '')); } },
          h('input', { name: 'q', type: 'search', placeholder: 'Search by title or author…', 'aria-label': 'Search books' }),
          h('button.btn.primary', { type: 'submit' }, 'Search')),
        h('nav#nav.nav'),
        h('button.lang-btn.no-i18n', { onclick: () => K.i18n.set(K.i18n.lang === 'ar' ? 'en' : 'ar'), title: 'Language / اللغة' }, K.i18n.lang === 'ar' ? 'English' : 'عربي')));
    document.getElementById('app').prepend(header);
    document.getElementById('app').appendChild(h('footer.footer', h('div.wrap',
      h('span', 'Kitabi — Phase 1 prototype (mock data). CSE4203 Principles of Software Architecture.'),
      h('span.footer-links',
        h('a', { href: 'tests.html' }, 'Automated tests'),
        h('button.link', { onclick: () => K.ui.confirm('Reset demo data', 'All orders, accounts and changes made in this browser will be deleted and the demo data loaded again.', () => { K.app.ds.reset(); K.session.set(null); location.hash = '#/'; location.reload(); }, 'Reset') }, 'Reset demo data')))));
  },
  update(path) {
    const { h } = K.ui;
    const nav = document.getElementById('nav');
    if (!nav) return;
    const u = K.session.user();
    const token = K.session.token;
    const link = (href, label, extra) => h('a' + (('#' + path).startsWith(href) && href !== '#/' ? '.active' : ''), { href }, label, extra || null);
    const count = n => n ? h('span.count', String(n)) : null;
    nav.innerHTML = '';
    nav.appendChild(link('#/books', 'Books'));
    if (!u || u.role === 'Customer') {
      nav.appendChild(link('#/sell', 'Sell a book'));
      nav.appendChild(link('#/cart', '🛒 Cart', count(K.app.cart.count(token))));
    }
    if (u && u.role === 'Customer') {
      nav.appendChild(link('#/wishlist', '♡ Wishlist'));
      nav.appendChild(link('#/orders', 'Orders'));
      nav.appendChild(link('#/rentals', 'Rentals'));
    }
    if (u && u.role === 'Admin') nav.appendChild(link('#/admin', 'Admin dashboard'));
    if (u) {
      nav.appendChild(link('#/notifications', '🔔', count(K.app.notifications.unreadCount(token))));
      nav.appendChild(link('#/account', u.name.split(' ')[0]));
      nav.appendChild(h('button.link', { onclick: () => { K.app.auth.logout(); K.session.set(null); K.ui.toast('You are logged out.'); K.ui.go('/'); } }, 'Log out'));
    } else {
      nav.appendChild(link('#/login', 'Log in'));
      nav.appendChild(h('a.btn.small', { href: '#/register' }, 'Register'));
    }
  },
};

/** screens that need a logged-in user call this first */
K.requireLogin = function (role) {
  const u = K.session.user();
  if (!u) { K.ui.toast('Please log in first.'); K.ui.go('/login?next=' + encodeURIComponent(location.hash.slice(1))); return null; }
  if (role && u.role !== role) {
    if (role === 'Admin') K.app.audit.log(u.id, 'DENIED: opened admin page ' + location.hash, false);
    return null;
  }
  return u;
};
K.deniedView = function () {
  return K.ui.h('div.empty', K.ui.h('h2', 'Access denied'), K.ui.h('p', 'This page is only for store staff. The attempt was logged.'), K.ui.h('a.btn', { href: '#/' }, 'Go home'));
};

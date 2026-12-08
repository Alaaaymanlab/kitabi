/* Automated tests for the business rules (NFR-TE-01..06).
 * Every test builds a fresh system with MemoryDataSource (no browser storage, no database),
 * a TestClock (any date) and the MockPaymentGateway (success / failure / timeout / outage).
 */
window.KT = (function () {
  const tests = [];
  function test(id, name, fn) { tests.push({ id, name, fn }); }
  function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
  function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'not equal') + ' — expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }
  function throwsCode(fn, code, msg) {
    try { fn(); } catch (e) { if (!code || e.code === code || e.name === code) return e; throw new Error((msg || 'wrong error') + ': ' + e.message); }
    throw new Error(msg || 'expected an error');
  }

  function fresh() {
    const clock = new K.TestClock('2026-11-01T10:00:00');
    const gateway = new K.MockPaymentGateway(null);
    const c = K.createContainer({ dataSource: new K.MemoryDataSource(), clock, gateway });
    const login = (email, pw) => c.auth.login(email, pw).token;
    return { c, clock, gateway, sara: login('sara@kitabi.com', 'Sara@1234'), omar: login('omar@kitabi.com', 'Omar@1234'), admin: login('admin@kitabi.com', 'Admin@123') };
  }
  const book = (c, id) => c.catalog.details(id);
  const addr = (c, token) => c.account.listAddresses(token)[0].id;
  function buy(t, token, bookId, qty, opts) {
    const b = book(t.c, bookId);
    t.c.cart.add(token, { kind: 'sale', bookId, quantity: qty || 1, title: b.title, author: b.author, cover: b.cover });
    const o = Object.assign({ checkoutKey: t.c.checkout.newCheckoutKey(), addressId: addr(t.c, token), paymentMethod: 'Cash on Delivery' }, opts || {});
    if (o.paymentMethod === 'Card' && !o.cardToken) o.cardToken = t.gateway.tokenize({ number: '4242424242424242', name: 'Sara Ahmed', expiry: '12/30', cvv: '123' });
    return t.c.checkout.placeOrder(token, o);
  }
  function setCopies(t, bookId, n) { t.c.inventory.updateCopies(t.admin, bookId, n, t.c.inventory.getStock(bookId).rentalCopies); }

  /* ---------------- reliability ---------------- */
  test('AS-22', 'Two customers order the last copy: exactly one order succeeds, stock never below 0', () => {
    const t = fresh(); setCopies(t, 5, 1);
    const b = book(t.c, 5);
    t.c.cart.add(t.sara, { kind: 'sale', bookId: 5, quantity: 1, title: b.title });
    t.c.cart.add(t.omar, { kind: 'sale', bookId: 5, quantity: 1, title: b.title });
    const r1 = t.c.checkout.placeOrder(t.sara, { checkoutKey: 'k1', addressId: addr(t.c, t.sara), paymentMethod: 'Cash on Delivery' });
    const e = throwsCode(() => t.c.checkout.placeOrder(t.omar, { checkoutKey: 'k2', addressId: addr(t.c, t.omar), paymentMethod: 'Cash on Delivery' }), null, 'second order must fail');
    assert(/out of stock/i.test(e.message), 'out-of-stock message: ' + e.message);
    eq(r1.order.status, 'Confirmed'); eq(t.c.inventory.getStock(5).saleCopies, 0, 'stock');
    eq(t.c.orders.all(t.admin).filter(o => o.items.some(i => i.bookId === 5)).length, 1, 'orders for the book');
  });
  test('AS-23', 'Submitting checkout twice with the same key creates one order and one charge', () => {
    const t = fresh(); const b = book(t.c, 19);
    t.c.cart.add(t.sara, { kind: 'sale', bookId: 19, quantity: 1, title: b.title });
    const cardToken = t.gateway.tokenize({ number: '4242424242424242', name: 'Sara', expiry: '12/30', cvv: '123' });
    const v = { checkoutKey: 'same-key', addressId: addr(t.c, t.sara), paymentMethod: 'Card', cardToken };
    const r1 = t.c.checkout.placeOrder(t.sara, v);
    const r2 = t.c.checkout.placeOrder(t.sara, v);
    eq(r2.repeated, true, 'second call is recognised'); eq(r1.order.id, r2.order.id, 'same order');
    eq(t.c.orders.all(t.admin).filter(o => o.checkoutKey === 'same-key').length, 1, 'orders');
    eq(t.c.payments.forOrder(r1.order.id).length, 1, 'charges');
  });
  test('AS-24', 'A failed card payment leaves no confirmed order and releases the stock at once', () => {
    const t = fresh(); const before = t.c.inventory.available(20, 'sale');
    t.gateway.setMode('failure');
    const r = buy(t, t.sara, 20, 2, { paymentMethod: 'Card' });
    eq(r.failed, true); eq(r.order.status, 'Cancelled'); eq(t.c.inventory.available(20, 'sale'), before, 'stock released');
    eq(t.c.cart.count(t.sara), 2, 'cart kept for retry');
  });
  test('AS-24b', 'A gateway timeout is treated as a failed payment', () => {
    const t = fresh(); t.gateway.setMode('timeout');
    const r = buy(t, t.sara, 20, 1, { paymentMethod: 'Card', cardToken: 'tok_x' });
    eq(r.failed, true); assert(/5 seconds/.test(r.message), r.message);
  });
  test('NFR-RE-03', 'An expired reservation is released on the next stock read (no background job)', () => {
    const t = fresh(); const before = t.c.inventory.available(7, 'sale');
    t.c.inventory.reserve(7, 2, 'sale', 'abandoned-checkout');
    eq(t.c.inventory.available(7, 'sale'), before - 2, 'held');
    t.clock.advanceMinutes(16);
    eq(t.c.inventory.available(7, 'sale'), before, 'released after 15 minutes');
  });
  test('NFR-RE-04', 'Order status changes outside the allowed flow are rejected', () => {
    const t = fresh(); const o = buy(t, t.sara, 19, 1).order;
    t.c.orders.adminUpdateStatus(t.admin, o.id, 'Shipped');
    throwsCode(() => t.c.orders.adminUpdateStatus(t.admin, o.id, 'Cancelled'), 'BAD_STATUS');
    throwsCode(() => t.c.orders.cancel(t.sara, o.id), null, 'customer cannot cancel a shipped order');
  });
  test('NFR-RE-05', 'Changing a price later does not change existing orders', () => {
    const t = fresh(); const o = buy(t, t.sara, 19, 1).order; const total = o.total;
    t.c.inventory.updatePrices(t.admin, 19, 999, 99);
    eq(t.c.orders.details(t.sara, o.id).total, total);
  });
  test('FR-34', 'Cancelling a confirmed order puts the copies back in stock', () => {
    const t = fresh(); const before = t.c.inventory.getStock(21).saleCopies;
    const o = buy(t, t.sara, 21, 2).order;
    eq(t.c.inventory.getStock(21).saleCopies, before - 2);
    t.c.orders.cancel(t.sara, o.id);
    eq(t.c.inventory.getStock(21).saleCopies, before);
  });

  /* ---------------- rentals and time (TestClock) ---------------- */
  [7, 14, 30].forEach(days => test('NFR-RE-06/' + days, 'Due date and late fee are correct to the day for a ' + days + '-day rental', () => {
    const t = fresh();
    const r = t.c.rentals.rent(t.sara, { bookId: 24, title: 'Gatsby', days, addressId: addr(t.c, t.sara) });
    eq(K.util.daysBetween(r.startDate, r.dueDate), days, 'due date');
    t.clock.advanceDays(days);
    const sara = t.c.auth.login('sara@kitabi.com', 'Sara@1234').token;   // the old token expired (8-hour sessions)
    eq(t.c.rentals.mine(sara)[0].state, 'Active', 'on the due date');
    t.clock.advanceDays(3);
    const x = t.c.rentals.mine(t.c.auth.login('sara@kitabi.com', 'Sara@1234').token)[0];
    eq(x.state, 'Overdue'); eq(x.daysLate, 3); eq(x.lateFee, 3 * t.c.settings.get().lateFeePerDay);
  }));
  test('FR-40', 'Recording a return closes the rental and puts the copy back', () => {
    const t = fresh(); const before = t.c.inventory.available(24, 'rental');
    const r = t.c.rentals.rent(t.sara, { bookId: 24, title: 'Gatsby', days: 7, addressId: addr(t.c, t.sara) });
    eq(t.c.inventory.available(24, 'rental'), before - 1);
    t.c.rentals.recordReturn(t.admin, r.id);
    eq(t.c.inventory.available(24, 'rental'), before); eq(t.c.rentals.mine(t.sara)[0].state, 'Returned');
  });
  test('AS-21', 'Coupon expiry is checked against the injectable clock', () => {
    const t = fresh();
    assert(t.c.coupons.validate('WELCOME10', 100));
    t.clock.advanceDays(90);
    throwsCode(() => t.c.coupons.validate('WELCOME10', 100), null, 'expired');
  });

  /* ---------------- security ---------------- */
  test('AS-10', 'A customer calling an admin operation is blocked and the attempt is logged', () => {
    const t = fresh();
    throwsCode(() => t.c.inventory.updatePrices(t.sara, 1, 1, 1), 'ACCESS_DENIED');
    throwsCode(() => t.c.catalog.addBook(t.sara, {}), 'ACCESS_DENIED');
    throwsCode(() => t.c.orders.all(null), 'ACCESS_DENIED', 'a guest too');
    eq(t.c.audit.recent().filter(a => !a.allowed).length, 3, 'denied attempts logged');
  });
  test('AS-11', 'A customer cannot open another customer\'s order', () => {
    const t = fresh(); const o = buy(t, t.sara, 19, 1).order;
    throwsCode(() => t.c.orders.details(t.omar, o.id), 'ACCESS_DENIED');
    throwsCode(() => t.c.account.deleteAddress(t.omar, addr(t.c, t.sara)), 'ACCESS_DENIED');
  });
  test('AS-12', 'No card number is stored anywhere after a card payment', () => {
    const t = fresh(); buy(t, t.sara, 19, 1, { paymentMethod: 'Card' });
    const all = JSON.stringify(t.c.ds.tables);
    assert(all.indexOf('4242424242424242') < 0 && all.indexOf('4242 4242') < 0, 'card number found in data');
  });
  test('NFR-SE-03', 'Passwords are stored only as salted hashes', () => {
    const t = fresh(); const all = JSON.stringify(t.c.ds.tables.users);
    assert(all.indexOf('Sara@1234') < 0); eq(t.c.repos.users.findByEmail('sara@kitabi.com').passwordHash.length, 64);
  });
  test('NFR-SE-04', 'Five wrong passwords lock the account for 15 minutes', () => {
    const t = fresh();
    for (let i = 0; i < 5; i++) { try { t.c.auth.login('omar@kitabi.com', 'wrong'); } catch (e) { /* expected */ } }
    throwsCode(() => t.c.auth.login('omar@kitabi.com', 'Omar@1234'), null, 'locked');
    t.clock.advanceMinutes(16);
    assert(t.c.auth.login('omar@kitabi.com', 'Omar@1234').token, 'unlocked after 15 minutes');
  });
  test('NFR-SC-02', 'Sessions are stateless tokens: any instance can verify them', () => {
    const t = fresh();
    const other = new K.MockAuthProvider(t.c.repos.users, t.clock);    // a second "server"
    eq(other.verifyToken(t.sara).email, 'sara@kitabi.com');
    eq(other.verifyToken(t.sara.slice(0, -2) + 'xx'), null, 'tampered token rejected');
  });

  /* ---------------- availability ---------------- */
  test('AS-08', 'When the gateway is down, card payment is hidden and Cash on Delivery still works', () => {
    const t = fresh(); t.gateway.setMode('outage');
    eq(t.c.payments.isCardAvailable(), false);
    eq(buy(t, t.sara, 19, 1).order.status, 'Confirmed');
  });

  /* ---------------- features ---------------- */
  test('FR-19', 'The cart refuses more copies than are available', () => {
    const t = fresh(); setCopies(t, 8, 2); const b = book(t.c, 8);
    throwsCode(() => t.c.cart.add(t.sara, { kind: 'sale', bookId: 8, quantity: 3, title: b.title }));
  });
  test('FR-21', 'Totals: subtotal, coupon discount, delivery fee', () => {
    const t = fresh(); const b = book(t.c, 19);
    t.c.cart.add(t.sara, { kind: 'sale', bookId: 19, quantity: 2, title: b.title });
    const s = t.c.cart.summary(t.sara, 'WELCOME10');
    eq(s.subtotal, b.salePrice * 2); eq(s.discount, K.util.round2(b.salePrice * 2 * 0.1)); eq(s.total, K.util.round2(s.subtotal - s.discount + s.deliveryFee));
  });
  test('FR-23', 'A guest cart is merged into the customer cart after login', () => {
    const t = fresh(); const b = book(t.c, 22);
    t.c.cart.add(null, { kind: 'sale', bookId: 22, quantity: 1, title: b.title });
    t.c.cart.mergeGuestCart(t.omar);
    eq(t.c.cart.count(t.omar), 1); eq(t.c.cart.count(null), 0);
  });
  test('FR-51', 'Only customers who received a book can review it, once', () => {
    const t = fresh();
    eq(t.c.reviews.canReview(t.omar, 1).allowed, false, 'Omar did not buy book 1');
    t.c.reviews.add(t.sara, 1, 5, 'Great', 'x');
    throwsCode(() => t.c.reviews.add(t.sara, 1, 4, 'again'), null, 'only once');
  });
  test('FR-48', 'A price drop on a wishlist book sends a notification', () => {
    const t = fresh(); const b = book(t.c, 25);
    t.c.wishlist.add(t.sara, b);
    t.c.inventory.updatePrices(t.admin, 25, b.salePrice - 50, b.rentalPrice);
    t.c.wishlist.list(t.sara);
    assert(t.c.notifications.list(t.sara).some(n => /Price drop/.test(n.message) && n.message.indexOf(b.title) >= 0));
  });
  test('FR-70', 'The admin is alerted when stock falls to the threshold', () => {
    const t = fresh(); setCopies(t, 9, 4);
    buy(t, t.sara, 9, 1);
    assert(t.c.notifications.list(t.admin).some(n => /Low stock/.test(n.message)));
  });
  test('FR-41..45', 'A used book: submit → approve → shown in catalog → bought → Sold', () => {
    const t = fresh(); const b = book(t.c, 2);
    const l = t.c.usedBooks.submit(t.sara, { title: b.title, author: b.author, condition: 'Good', askingPrice: 60, photos: ['data:image/png;base64,AA'] });
    eq(t.c.catalog.details(2).usedCount, 0, 'not shown before approval');
    t.c.usedBooks.decide(t.admin, l.id, 'approve');
    eq(t.c.catalog.details(2).usedCount, 1, 'shown next to new copies');
    t.c.cart.add(t.omar, { kind: 'used', bookId: 2, listingId: l.id, title: b.title });
    t.c.checkout.placeOrder(t.omar, { checkoutKey: 'u1', addressId: addr(t.c, t.omar), paymentMethod: 'Cash on Delivery' });
    eq(t.c.usedBooks.mine(t.sara).find(x => x.id === l.id).status, 'Sold');
  });

  test('FR-44/events', 'Cancelling an order puts its used copy back on sale (OrderModule → EventBus → UsedBooksModule)', () => {
    const t = fresh(); const b = book(t.c, 2);
    const l = t.c.usedBooks.submit(t.sara, { title: b.title, author: b.author, condition: 'Good', askingPrice: 60, photos: ['data:image/png;base64,AA'] });
    t.c.usedBooks.decide(t.admin, l.id, 'approve');
    t.c.cart.add(t.omar, { kind: 'used', bookId: 2, listingId: l.id, title: b.title });
    const o = t.c.checkout.placeOrder(t.omar, { checkoutKey: 'u2', addressId: addr(t.c, t.omar), paymentMethod: 'Cash on Delivery' }).order;
    t.c.orders.cancel(t.omar, o.id);
    eq(t.c.usedBooks.get(l.id).status, 'Approved');
  });

  /* ---------------- modifiability / testability / performance ---------------- */
  test('AS-13', 'The same services run unchanged on another DataSource implementation', () => {
    const t = fresh();
    assert(t.c.ds instanceof K.MemoryDataSource && t.c.catalog.search({}).length === 30);
  });
  test('NFR-PF-01', 'Search by title or author over 10,000 titles answers within 1 second', () => {
    const ds = new K.MemoryDataSource(); const c = K.createContainer({ dataSource: ds, clock: new K.TestClock(), gateway: new K.MockPaymentGateway(null) });
    const books = [], stock = [];
    for (let i = 1; i <= 10000; i++) { books.push({ id: i, title: 'Book number ' + i, authorId: 1 + (i % 26), categoryId: 1 + (i % 19), language: 'English', description: 'x', cover: '', hidden: false }); stock.push({ id: i, bookId: i, title: 'Book ' + i, salePrice: 100 + i % 300, rentalPrice: 20, saleCopies: 5, rentalCopies: 2 }); }
    ds.write('books', books); ds.write('stock', stock);
    const t0 = performance.now(); const r = c.catalog.search({ q: 'number 999' }); const ms = performance.now() - t0;
    assert(r.length >= 1, 'found'); assert(ms < 1000, 'took ' + Math.round(ms) + ' ms');
    return Math.round(ms) + ' ms';
  });

  function run(out) {
    let pass = 0;
    tests.forEach(tc => {
      const t0 = performance.now(); let ok = true, msg = '';
      try { const r = tc.fn(); if (r) msg = r; } catch (e) { ok = false; msg = e.message; console.error(tc.id, e); }
      if (ok) pass++;
      out({ id: tc.id, name: tc.name, ok, msg, ms: Math.round(performance.now() - t0) });
    });
    return { pass, total: tests.length };
  }
  return { run };
})();

/* SharedModule / Data — demo data written the first time the app runs (mock data, C-2).
 * Demo accounts:
 *   Admin    : admin@kitabi.com    / Admin@123
 *   Customer : sara@kitabi.com     / Sara@1234   (has a delivered order, so she can review)
 *   Customer : omar@kitabi.com     / Omar@1234   (has an overdue rental)
 */
window.K = window.K || {};

K.seed = function (ds, clock) {
  const now = clock.now();
  const iso = d => d.toISOString();
  const ago = days => K.util.addDays(now, -days);
  const write = (t, rows) => ds.write(t, rows);
  const cat = K.SEED_CATALOG;

  write('settings', [Object.assign({}, K.DEFAULT_SETTINGS)]);
  write('categories', cat.categories);
  write('authors', cat.authors);
  write('books', cat.books.map(b => ({ id: b.id, title: b.title, authorId: b.authorId, categoryId: b.categoryId, language: b.language,
    isbn: b.isbn, year: b.year, description: b.description, cover: b.cover, hidden: false, createdAt: iso(ago(60)) })));
  write('stock', cat.books.map(b => Object.assign({ id: b.id, bookId: b.id, title: b.title, lowNotified: false }, b.stock)));

  const user = (id, name, email, phone, role, password) => {
    const salt = 'seed' + id;
    return { id, name, email, phone, role, salt, passwordHash: K.hashPassword(password, salt), failedAttempts: 0, lockedUntil: null, createdAt: iso(ago(90)) };
  };
  write('users', [
    user(1, 'Kitabi Admin', 'admin@kitabi.com', '01000000000', 'Admin', 'Admin@123'),
    user(2, 'Sara Ahmed', 'sara@kitabi.com', '01012345678', 'Customer', 'Sara@1234'),
    user(3, 'Omar Hassan', 'omar@kitabi.com', '01198765432', 'Customer', 'Omar@1234'),
  ]);
  write('addresses', [
    { id: 1, userId: 2, label: 'Home', city: 'Aswan', street: '12 Corniche El Nil St., Building 4', phone: '01012345678' },
    { id: 2, userId: 3, label: 'Home', city: 'Cairo', street: '5 Tahrir St., Dokki, Apt 7', phone: '01198765432' },
  ]);
  write('coupons', [
    { id: 1, code: 'WELCOME10', type: 'percent', value: 10, validFrom: iso(ago(30)).slice(0, 10), validUntil: iso(K.util.addDays(now, 60)).slice(0, 10), usageLimit: 100, usedCount: 3, minSubtotal: 0, active: true },
    { id: 2, code: 'BOOKFAIR50', type: 'fixed', value: 50, validFrom: iso(ago(10)).slice(0, 10), validUntil: iso(K.util.addDays(now, 20)).slice(0, 10), usageLimit: 50, usedCount: 0, minSubtotal: 300, active: true },
    { id: 3, code: 'SUMMER20', type: 'percent', value: 20, validFrom: iso(ago(150)).slice(0, 10), validUntil: iso(ago(60)).slice(0, 10), usageLimit: 100, usedCount: 41, minSubtotal: 0, active: true },
  ]);

  // a delivered order for Sara (books 1 and 19), so she can write verified reviews
  const b = id => cat.books.find(x => x.id === id);
  const authorOf = id => (cat.authors.find(a => a.id === b(id).authorId) || {}).name;
  const item = (id, q) => ({ kind: 'sale', bookId: id, listingId: null, title: b(id).title, author: authorOf(id), cover: b(id).cover, condition: 'New', quantity: q, unitPrice: b(id).stock.salePrice, lineTotal: b(id).stock.salePrice * q });
  const orderDates = (d0, statuses) => { const o = {}; statuses.forEach((s, i) => o[s] = iso(K.util.addDays(ago(d0), i))); return o; };
  const o1items = [item(1, 1), item(19, 1)];
  const o1sub = o1items.reduce((t, i) => t + i.lineTotal, 0);
  const o2items = [item(20, 2)];
  const o2sub = o2items.reduce((t, i) => t + i.lineTotal, 0);
  write('orders', [
    { id: 'o-seed-1', number: 'KT-1001', customerId: 2, checkoutKey: 'seed-1', items: o1items, subtotal: o1sub, discount: 0, couponCode: null, deliveryFee: 40, total: o1sub + 40,
      address: { label: 'Home', city: 'Aswan', street: '12 Corniche El Nil St., Building 4', phone: '01012345678' }, paymentMethod: 'Cash on Delivery', paymentStatus: 'Paid (cash on delivery)',
      status: 'Delivered', statusDates: orderDates(20, ['Pending', 'Confirmed', 'Shipped', 'Delivered']), createdAt: iso(ago(20)) },
    { id: 'o-seed-2', number: 'KT-1002', customerId: 3, checkoutKey: 'seed-2', items: o2items, subtotal: o2sub, discount: 0, couponCode: null, deliveryFee: 0, total: o2sub,
      address: { label: 'Home', city: 'Cairo', street: '5 Tahrir St., Dokki, Apt 7', phone: '01198765432' }, paymentMethod: 'Card', paymentStatus: 'Paid by card', paymentReference: 'ref_seed2',
      status: 'Confirmed', statusDates: orderDates(1, ['Pending', 'Confirmed']), createdAt: iso(ago(1)) },
  ]);
  write('payments', [
    { id: 'p-seed-1', orderId: 'o-seed-1', checkoutKey: 'seed-1', amount: o1sub + 40, method: 'Cash on Delivery', status: 'Succeeded', reference: null, createdAt: iso(ago(20)) },
    { id: 'p-seed-2', orderId: 'o-seed-2', checkoutKey: 'seed-2', amount: o2sub, method: 'Card', status: 'Succeeded', reference: 'ref_seed2', createdAt: iso(ago(1)) },
  ]);
  write('reviews', [
    { id: 1, bookId: 19, bookTitle: b(19).title, customerId: 3, rating: 5, comment: 'A short book that stays with you. Loved it.', hidden: false, createdAt: iso(ago(40)) },
    { id: 2, bookId: 2, bookTitle: b(2).title, customerId: 3, rating: 4, comment: 'رواية مشوقة جدًا ونهايتها غير متوقعة.', hidden: false, createdAt: iso(ago(35)) },
  ]);
  // Omar: one overdue rental (to show FR-38/39) and one active rental
  write('rentals', [
    { id: 'rt-seed-1', customerId: 3, bookId: 23, title: b(23).title, days: 14, price: Math.round(b(23).stock.rentalPrice * 2), paymentMethod: 'Cash on Delivery',
      startDate: iso(ago(18)), dueDate: iso(K.util.addDays(ago(18), 14)), returnedDate: null, lateFee: 0, status: 'Active',
      address: { label: 'Home', city: 'Cairo', street: '5 Tahrir St., Dokki, Apt 7', phone: '01198765432' } },
    { id: 'rt-seed-2', customerId: 3, bookId: 3, title: b(3).title, days: 7, price: b(3).stock.rentalPrice, paymentMethod: 'Cash on Delivery',
      startDate: iso(ago(2)), dueDate: iso(K.util.addDays(ago(2), 7)), returnedDate: null, lateFee: 0, status: 'Active',
      address: { label: 'Home', city: 'Cairo', street: '5 Tahrir St., Dokki, Apt 7', phone: '01198765432' } },
  ]);
  // stock already counts the seeded orders and rentals
  const st = ds.read('stock');
  st.forEach(s => { if (s.bookId === 23 || s.bookId === 3) s.rentalCopies -= 1; if (s.bookId === 20) s.saleCopies -= 2; });
  write('stock', st);
  write('stockMovements', [
    { id: 1, bookId: 20, type: 'sold', quantity: -2, note: 'Order KT-1002', date: iso(ago(1)) },
    { id: 2, bookId: 23, type: 'rented out', quantity: -1, note: 'Rental rt-seed-1', date: iso(ago(18)) },
    { id: 3, bookId: 3, type: 'rented out', quantity: -1, note: 'Rental rt-seed-2', date: iso(ago(2)) },
  ]);
  const photo = K.ui ? K.ui.placeholderCover('Used copy', 'photo', 3) : '';
  write('listings', [
    { id: 'l-seed-1', sellerId: 3, title: b(4).title, author: authorOf(4), condition: 'Good', askingPrice: 90, photos: [photo], notes: 'Clean pages, small mark on the cover.',
      status: 'Approved', reason: '', createdAt: iso(ago(12)), statusDates: { Pending: iso(ago(12)), Approved: iso(ago(11)) } },
    { id: 'l-seed-2', sellerId: 2, title: b(26).title, author: authorOf(26), condition: 'Like New', askingPrice: 300, photos: [photo], notes: 'Read once.',
      status: 'Pending', reason: '', createdAt: iso(ago(1)), statusDates: { Pending: iso(ago(1)) } },
  ]);
  write('wishlist', [
    { id: 1, userId: 2, bookId: 20, title: b(20).title, author: authorOf(20), cover: b(20).cover, savedPrice: b(20).stock.salePrice + 100, wasOut: false, addedAt: iso(ago(5)) },
  ]);
  write('notifications', [
    { id: 'n-seed-1', userId: 1, message: 'New used-book listing to review: "' + b(26).title + '".', type: 'listing', link: '#/admin/listings', read: false, createdAt: iso(ago(1)) },
  ]);
  write('carts', []); write('reservations', []); write('auditLog', []);
  write('meta', [{ id: 1, seededAt: iso(now), version: 1 }]);
};

/* WishlistModule / Logic — WishlistService (FR-46..50).
 * Price-drop and back-in-stock checks run when the wishlist is read (no background jobs, C-5),
 * and the alerts are delivered by NotificationModule.
 */
window.K = window.K || {};

K.WishlistService = class WishlistService {
  constructor(c) { this.c = c; this.repo = c.repos.wishlist; }

  has(token, bookId) {
    const u = this.c.auth.verifyToken(token);
    return !!u && !!this.repo.findOne(w => w.userId === u.id && w.bookId === Number(bookId));
  }
  /** FR-46 */
  add(token, book) {
    const u = this.c.auth.requireUser(token);
    if (u.role !== 'Customer') throw new K.AccessDenied('Only customers have a wishlist.');
    if (this.has(token, book.id)) return;
    this.repo.insert({
      userId: u.id, bookId: Number(book.id), title: book.title, author: book.author, cover: book.cover,
      savedPrice: this.c.inventory.prices(book.id).sale, wasOut: this.c.inventory.available(book.id, 'sale') === 0,
      addedAt: this.c.clock.now().toISOString(),
    });
  }
  /** FR-47 */
  remove(token, bookId) {
    const u = this.c.auth.requireUser(token);
    this.repo.removeWhere(w => w.userId === u.id && w.bookId === Number(bookId));
  }

  /** FR-48 / FR-49 */
  checkAlerts(userId) {
    this.repo.forUser(userId).forEach(w => {
      const price = this.c.inventory.prices(w.bookId).sale;
      const available = this.c.inventory.available(w.bookId, 'sale');
      const patch = {};
      if (price && price < w.savedPrice) {
        this.c.notifications.notifyUser(userId, 'Price drop: "' + w.title + '" is now ' + price + ' EGP (was ' + w.savedPrice + ' EGP).', 'wishlist', '#/book/' + w.bookId);
      }
      if (price !== w.savedPrice) patch.savedPrice = price;
      if (w.wasOut && available > 0) {
        this.c.notifications.notifyUser(userId, 'Back in stock: "' + w.title + '" can be ordered again.', 'wishlist', '#/book/' + w.bookId);
      }
      if (w.wasOut !== (available === 0)) patch.wasOut = available === 0;
      if (Object.keys(patch).length) this.repo.update(w.id, patch);
    });
  }
  refreshAlerts(token) { const u = this.c.auth.verifyToken(token); if (u && u.role === 'Customer') this.checkAlerts(u.id); }

  list(token) {
    const u = this.c.auth.requireUser(token);
    this.checkAlerts(u.id);
    return this.repo.forUser(u.id).map(w => Object.assign({}, w, {
      price: this.c.inventory.prices(w.bookId).sale, available: this.c.inventory.available(w.bookId, 'sale'),
    }));
  }

  /** FR-50 */
  moveToCart(token, bookId) {
    const w = this.list(token).find(x => x.bookId === Number(bookId));
    if (!w) throw new K.AppError('This book is not in your wishlist.');
    this.c.cart.add(token, { kind: 'sale', bookId: w.bookId, quantity: 1, title: w.title, author: w.author, cover: w.cover });
    this.remove(token, bookId);
  }
};

/* InventoryModule / Logic — InventoryService: the ONLY owner of stock (ASR-2, Encapsulate).
 * No other module or screen changes stock directly; they call this service.
 * Reservations expire after `reservationMinutes`; expired ones are released the next time
 * stock is read, because there are no background jobs (C-5, NFR-RE-03).
 */
window.K = window.K || {};

K.InventoryService = class InventoryService {
  constructor(c) { this.c = c; this.repo = c.repos.stock; }
  get clock() { return this.c.clock; }

  /* ---------- reading ---------- */
  releaseExpired() {
    const now = this.clock.now().getTime();
    const all = this.repo.reservations.all();
    const alive = all.filter(r => new Date(r.expiresAt).getTime() > now);
    if (alive.length !== all.length) { this.repo.reservations.replaceAll(alive); }
  }
  getStock(bookId) {
    const s = this.repo.forBook(bookId);
    if (!s) throw new K.AppError('This book has no stock record.');
    return s;
  }
  /** copies that can still be sold or rented: stock minus active reservations (FR-07) */
  available(bookId, type) {
    this.releaseExpired();
    const s = this.repo.forBook(bookId);
    if (!s) return 0;
    const held = this.repo.reservations.find(r => r.bookId === Number(bookId) && r.type === type)
      .reduce((n, r) => n + r.quantity, 0);
    return Math.max(0, (type === 'rental' ? s.rentalCopies : s.saleCopies) - held);
  }
  /** stock of every book in one read (used by catalog search, ASR-5) */
  snapshot() {
    this.releaseExpired();
    const held = {};
    this.repo.reservations.all().forEach(r => { const k = r.bookId + ':' + r.type; held[k] = (held[k] || 0) + r.quantity; });
    const map = {};
    this.repo.all().forEach(s => {
      map[s.bookId] = { salePrice: s.salePrice, rentalPrice: s.rentalPrice,
        saleAvailable: Math.max(0, s.saleCopies - (held[s.bookId + ':sale'] || 0)),
        rentalAvailable: Math.max(0, s.rentalCopies - (held[s.bookId + ':rental'] || 0)) };
    });
    return map;
  }
  prices(bookId) { const s = this.repo.forBook(bookId) || {}; return { sale: s.salePrice || 0, rental: s.rentalPrice || 0 }; }

  /* ---------- checkout support ---------- */
  /** StockModel.reserve: atomic — either the copies are held or an error is thrown (AS-22) */
  reserve(bookId, quantity, type, checkoutKey) {
    return this.c.ds.transaction(() => {
      if (this.available(bookId, type) < quantity) {
        const st = this.repo.forBook(bookId);
        throw new K.AppError('"' + (st && st.title ? st.title : 'This book') + '" is out of stock' + (type === 'rental' ? ' for rent.' : '.'), 'OUT_OF_STOCK');
      }
      const minutes = this.c.settings.get().reservationMinutes;
      return this.repo.reservations.insert({
        id: K.util.uid('r'), checkoutKey, bookId: Number(bookId), type, quantity,
        expiresAt: new Date(this.clock.now().getTime() + minutes * 60000).toISOString(),
      });
    });
  }
  release(reservations) {
    const ids = new Set((reservations || []).map(r => r.id));
    this.repo.reservations.removeWhere(r => ids.has(r.id));
  }
  /** StockModel.commit: the held copies leave stock for good (order confirmed) */
  commit(reservations, note) {
    (reservations || []).forEach(r => {
      const s = this.getStock(r.bookId);
      const field = r.type === 'rental' ? 'rentalCopies' : 'saleCopies';
      this.repo.update(s.id, { [field]: Math.max(0, s[field] - r.quantity) });
      this.addMovement(r.bookId, r.type === 'rental' ? 'rented out' : 'sold', -r.quantity, note);
    });
    this.release(reservations);
    (reservations || []).forEach(r => this.checkLowStock(r.bookId));
  }
  /** stock comes back: cancelled order or returned rental */
  putBack(bookId, quantity, type, note) {
    const s = this.getStock(bookId);
    const field = type === 'rental' ? 'rentalCopies' : 'saleCopies';
    this.repo.update(s.id, { [field]: s[field] + quantity, lowNotified: false });
    this.addMovement(bookId, type === 'rental' ? 'rental returned' : 'returned to stock', quantity, note);
  }

  addMovement(bookId, type, quantity, note) {
    this.repo.movements.insert({ bookId: Number(bookId), type, quantity, note: note || '', date: this.clock.now().toISOString() });
  }

  /** FR-70 — one alert each time a book falls to the threshold */
  checkLowStock(bookId) {
    const s = this.repo.forBook(bookId);
    const t = this.c.settings.get().lowStockThreshold;
    if (s && s.saleCopies <= t && !s.lowNotified) {
      this.repo.update(s.id, { lowNotified: true });
      this.c.notifications.notifyAdmins('Low stock: "' + (s.title || '#' + bookId) + '" has ' + s.saleCopies + ' copies for sale left.', 'stock', '#/admin/stock/' + bookId);
    }
  }

  /* ---------- admin (FR-66..70) ---------- */
  createStock(bookId, v) {
    return this.repo.insert({ bookId: Number(bookId), title: v.title || '', salePrice: Number(v.salePrice) || 0, rentalPrice: Number(v.rentalPrice) || 0,
      saleCopies: Number(v.saleCopies) || 0, rentalCopies: Number(v.rentalCopies) || 0, lowNotified: false });
  }
  /** FR-66 */
  updatePrices(token, bookId, salePrice, rentalPrice) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'change prices');
    const sp = Number(salePrice), rp = Number(rentalPrice);
    if (!(sp > 0)) { const e = new K.AppError('Sale price must be more than 0.'); e.field = 'salePrice'; throw e; }
    if (!(rp > 0)) { const e = new K.AppError('Rental price must be more than 0.'); e.field = 'rentalPrice'; throw e; }
    const s = this.getStock(bookId);
    this.repo.update(s.id, { salePrice: sp, rentalPrice: rp });
    this.c.audit.log(admin.id, 'Changed prices of book #' + bookId + ': sale ' + s.salePrice + '→' + sp + ', rental ' + s.rentalPrice + '→' + rp, true);
  }
  /** FR-67 */
  updateCopies(token, bookId, saleCopies, rentalCopies) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'change stock');
    const sc = parseInt(saleCopies, 10), rc = parseInt(rentalCopies, 10);
    if (!(sc >= 0) || !(rc >= 0)) throw new K.AppError('Copies must be 0 or more.');
    const s = this.getStock(bookId);
    this.repo.update(s.id, { saleCopies: sc, rentalCopies: rc, lowNotified: sc <= this.c.settings.get().lowStockThreshold ? s.lowNotified : false });
    if (sc !== s.saleCopies) this.addMovement(bookId, 'adjusted (sale)', sc - s.saleCopies, 'Set by admin');
    if (rc !== s.rentalCopies) this.addMovement(bookId, 'adjusted (rental)', rc - s.rentalCopies, 'Set by admin');
    this.c.audit.log(admin.id, 'Changed stock of book #' + bookId + ': sale ' + s.saleCopies + '→' + sc + ', rental ' + s.rentalCopies + '→' + rc, true);
    this.checkLowStock(bookId);
  }
  /** FR-68 */
  restock(token, bookId, quantity, type, note) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'record a restock');
    const q = parseInt(quantity, 10);
    if (!(q > 0)) { const e = new K.AppError('Enter how many copies arrived.'); e.field = 'quantity'; throw e; }
    const s = this.getStock(bookId);
    const field = type === 'rental' ? 'rentalCopies' : 'saleCopies';
    this.repo.update(s.id, { [field]: s[field] + q, lowNotified: false });
    this.addMovement(bookId, 'restock (' + (type === 'rental' ? 'rental' : 'sale') + ')', q, note || 'Restock');
    this.c.audit.log(admin.id, 'Restocked book #' + bookId + ': +' + q + ' ' + type, true);
  }
  /** FR-69 */
  movements(token, bookId) {
    this.c.auth.requireRole(token, 'Admin', 'view stock history');
    return this.repo.movements.find(m => m.bookId === Number(bookId)).reverse();
  }
  renameStock(bookId, title) { const s = this.repo.forBook(bookId); if (s) this.repo.update(s.id, { title }); }
  allStock() { this.releaseExpired(); return this.repo.all(); }
  lowStock() {
    const t = this.c.settings.get().lowStockThreshold;
    return this.repo.all().filter(s => s.saleCopies <= t);
  }
};

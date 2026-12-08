/* UsedBooksModule / Logic — ListingService: used-book listings and their approval (FR-41..45).
 * Status flow: Pending → Approved | Rejected;  Approved → Sold (when a customer buys it).
 * Uses NotificationModule to inform the seller.
 */
window.K = window.K || {};

K.LISTING_CONDITIONS = ['Like New', 'Good', 'Acceptable'];

K.ListingService = class ListingService {
  constructor(c) {
    this.c = c; this.repo = c.repos.listings;
    if (c.events) c.events.on('order.cancelled', order => this.reopenForOrder(order));   // put used copies back on sale
  }

  /** FR-41 — title, author, condition, photos and asking price. Approved listings are shown in the
   *  catalog next to new copies of the same title (FR-45); CatalogModule matches them by title. */
  submit(token, v) {
    const u = this.c.auth.requireUser(token);
    if (u.role !== 'Customer') throw new K.AccessDenied('Only customers can sell used books.');
    const err = (f, m) => { const e = new K.AppError(m); e.field = f; throw e; };
    if (!v.title || v.title.trim().length < 2) err('title', 'Enter the book title.');
    if (!v.author || v.author.trim().length < 2) err('author', 'Enter the author name.');
    if (!K.LISTING_CONDITIONS.includes(v.condition)) err('condition', 'Choose the condition.');
    const price = Number(v.askingPrice);
    if (!(price >= 10)) err('askingPrice', 'Asking price must be at least 10 EGP.');
    if (!v.photos || !v.photos.length) err('photos', 'Add at least one photo of the book.');
    if (v.photos.length > 3) err('photos', 'You can add up to 3 photos.');
    const now = this.c.clock.now().toISOString();
    const listing = this.repo.insert({
      id: K.util.uid('l'), sellerId: u.id, title: v.title.trim(), author: v.author.trim(),
      condition: v.condition, askingPrice: price, photos: v.photos, notes: (v.notes || '').trim(),
      status: 'Pending', reason: '', createdAt: now, statusDates: { Pending: now },
    });
    this.c.notifications.notifyAdmins('New used-book listing to review: "' + listing.title + '".', 'listing', '#/admin/listings');
    return listing;
  }

  /** FR-44 */
  mine(token) {
    const u = this.c.auth.requireUser(token);
    return this.repo.forSeller(u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** all approved copies grouped by normalized title, in one read */
  approvedByTitle() {
    const map = {};
    this.repo.find(l => l.status === 'Approved').forEach(l => { const t = K.util.normalize(l.title); (map[t] = map[t] || []).push(l); });
    return map;
  }
  /** FR-45 — approved, not yet sold copies of a title */
  approvedForTitle(title) {
    const t = K.util.normalize(title);
    return this.repo.find(l => l.status === 'Approved' && K.util.normalize(l.title) === t);
  }
  get(id) { return this.repo.findById(id); }

  setStatus(listing, status, reason) {
    const dates = Object.assign({}, listing.statusDates, { [status]: this.c.clock.now().toISOString() });
    return this.repo.update(listing.id, { status, reason: reason || '', statusDates: dates });
  }

  /** FR-42 / FR-43 — Figure 2.9: the role is checked first and the decision is written to the audit log */
  decide(token, listingId, decision, reason) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'approve or reject listings');
    const l = this.repo.findById(listingId);
    if (!l) throw new K.AppError('Listing not found.');
    if (l.status !== 'Pending') throw new K.AppError('This listing was already ' + l.status.toLowerCase() + '.');
    if (decision === 'reject' && (!reason || reason.trim().length < 5)) { const e = new K.AppError('Write the reason for rejecting (5 characters or more).'); e.field = 'reason'; throw e; }
    const status = decision === 'approve' ? 'Approved' : 'Rejected';
    this.setStatus(l, status, decision === 'reject' ? reason.trim() : '');
    this.c.audit.log(admin.id, status + ' listing "' + l.title + '"', true);
    this.c.notifications.notifyUser(l.sellerId, 'Your listing "' + l.title + '" was ' + status.toLowerCase() + (decision === 'reject' ? ': ' + reason.trim() : '. It is now shown in the catalog.'), 'listing', '#/my-listings');
  }
  pending(token) { this.c.auth.requireRole(token, 'Admin', 'review listings'); return this.repo.find(l => l.status === 'Pending'); }
  all(token) {
    this.c.auth.requireRole(token, 'Admin', 'review listings');
    return this.repo.all().map(l => { const u = this.c.repos.users.findById(l.sellerId); return Object.assign({}, l, { sellerName: u ? u.name : '?' }); })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /* ---- selling a used copy (called by CartCheckoutModule) ---- */
  /** a used copy is one item: it is held by marking it Reserved with the checkout key */
  hold(listingId, checkoutKey, buyerId) {
    const l = this.repo.findById(listingId);
    if (!l || l.status !== 'Approved') throw new K.AppError('This used copy was already sold.', 'OUT_OF_STOCK');
    if (l.sellerId === buyerId) throw new K.AppError('You cannot buy your own used book.');
    return this.repo.update(l.id, { status: 'Reserved', heldBy: checkoutKey });
  }
  unhold(listingId) {
    const l = this.repo.findById(listingId);
    if (l && l.status === 'Reserved') this.repo.update(l.id, { status: 'Approved', heldBy: null });
  }
  markSold(listingId, orderNumber) {
    const l = this.repo.findById(listingId);
    if (!l) return;
    this.setStatus(l, 'Sold');
    this.repo.update(l.id, { heldBy: null, soldInOrder: orderNumber });
    this.c.notifications.notifyUser(l.sellerId, 'Your used copy of "' + l.title + '" was sold (order ' + orderNumber + ').', 'listing', '#/my-listings');
  }
  /** when an order with a used copy is cancelled, the copy is shown for sale again */
  reopenForOrder(order) {
    (order.items || []).filter(it => it.kind === 'used').forEach(it => {
      const l = this.repo.findById(it.listingId);
      if (l && (l.status === 'Sold' || l.status === 'Reserved')) { this.setStatus(l, 'Approved'); this.repo.update(l.id, { heldBy: null, soldInOrder: null }); }
    });
  }
};

/* ReviewModule / Logic — verified reviews (FR-51..55).
 * Only a customer who bought the book AND received it (order Delivered) can rate and review it, once per book.
 */
window.K = window.K || {};

K.ReviewService = class ReviewService {
  constructor(c) { this.c = c; this.repo = c.repos.reviews; }

  /** FR-53 */
  average(bookId) {
    const list = this.repo.forBook(bookId).filter(r => !r.hidden);
    if (!list.length) return { average: 0, count: 0 };
    return { average: K.util.round2(list.reduce((s, r) => s + r.rating, 0) / list.length), count: list.length };
  }
  /** averages of every book in one read */
  averagesByBook() {
    const sums = {};
    this.repo.all().filter(r => !r.hidden).forEach(r => { const s = sums[r.bookId] = sums[r.bookId] || { total: 0, count: 0 }; s.total += r.rating; s.count++; });
    const out = {};
    Object.keys(sums).forEach(k => { out[k] = { average: K.util.round2(sums[k].total / sums[k].count), count: sums[k].count }; });
    return out;
  }
  /** FR-54 */
  list(bookId) {
    return this.repo.forBook(bookId).filter(r => !r.hidden).map(r => {
      const u = this.c.repos.users.findById(r.customerId);
      return Object.assign({}, r, { customerName: u ? u.name.split(' ')[0] : 'Customer' });
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** returns { allowed, reason } so the screen can explain why the form is not shown */
  canReview(token, bookId) {
    const u = this.c.auth.verifyToken(token);
    if (!u || u.role !== 'Customer') return { allowed: false, reason: 'Log in as a customer to review books you bought.' };
    if (this.repo.findOne(r => r.bookId === Number(bookId) && r.customerId === u.id)) return { allowed: false, reason: 'You already reviewed this book.' };
    if (!this.c.orders.hasReceived(u.id, bookId)) return { allowed: false, reason: 'Only customers who bought and received this book can review it.' };
    return { allowed: true };
  }

  /** FR-51 (rating) and FR-52 (written review) */
  add(token, bookId, rating, comment, bookTitle) {
    const u = this.c.auth.requireUser(token);
    const check = this.canReview(token, bookId);
    if (!check.allowed) throw new K.AppError(check.reason);
    const r = parseInt(rating, 10);
    if (!(r >= 1 && r <= 5)) { const e = new K.AppError('Choose from 1 to 5 stars.'); e.field = 'rating'; throw e; }
    const review = this.repo.insert({ bookId: Number(bookId), bookTitle: bookTitle || '', customerId: u.id, rating: r, comment: (comment || '').trim(), hidden: false, createdAt: this.c.clock.now().toISOString() });
    return review;
  }

  /** FR-55 */
  setHidden(token, id, hidden) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'moderate reviews');
    this.repo.update(id, { hidden: !!hidden });
    this.c.audit.log(admin.id, (hidden ? 'Hid' : 'Showed') + ' review #' + id, true);
  }
  allForAdmin(token) {
    this.c.auth.requireRole(token, 'Admin', 'moderate reviews');
    return this.repo.all().map(r => {
      const u = this.c.repos.users.findById(r.customerId);
      return Object.assign({}, r, { customerName: u ? u.name : '?' });
    }).reverse();
  }
};

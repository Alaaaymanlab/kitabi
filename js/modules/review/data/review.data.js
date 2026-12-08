/* ReviewModule / Data — ReviewRepository. */
window.K = window.K || {};

K.ReviewRepository = class ReviewRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'reviews'); }
  forBook(bookId) { return this.find(r => r.bookId === Number(bookId)); }
};

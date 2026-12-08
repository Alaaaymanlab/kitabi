/* WishlistModule / Data — WishlistRepository. */
window.K = window.K || {};

K.WishlistRepository = class WishlistRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'wishlist'); }
  forUser(userId) { return this.find(w => w.userId === userId); }
};

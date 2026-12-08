/* CartCheckoutModule / Data — CartRepository. A guest's cart is kept under the owner "guest" until login (FR-23). */
window.K = window.K || {};

K.CartRepository = class CartRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'carts'); }
  forOwner(owner) {
    return this.findOne(c => c.owner === owner) || this.insert({ owner, items: [] });
  }
};

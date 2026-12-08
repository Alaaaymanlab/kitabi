/* UsedBooksModule / Data — ListingRepository. */
window.K = window.K || {};

K.ListingRepository = class ListingRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'listings'); }
  forSeller(sellerId) { return this.find(l => l.sellerId === sellerId); }
};

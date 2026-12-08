/* RentalModule / Data — RentalRepository. */
window.K = window.K || {};

K.RentalRepository = class RentalRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'rentals'); }
  forCustomer(customerId) { return this.find(r => r.customerId === customerId); }
};

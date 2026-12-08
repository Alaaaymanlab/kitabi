/* InventoryModule / Data — StockRepository.
 * Holds three tables that belong only to the Inventory module:
 *   stock          one row per book: sale/rental copies and prices        (StockModel)
 *   reservations   copies held during checkout, with an expiry time       (ReservationModel)
 *   stockMovements history of every change in stock                       (StockMovementModel)
 */
window.K = window.K || {};

K.StockRepository = class StockRepository extends K.BaseRepository {
  constructor(ds) {
    super(ds, 'stock');
    this.reservations = new K.BaseRepository(ds, 'reservations');
    this.movements = new K.BaseRepository(ds, 'stockMovements');
  }
  forBook(bookId) { return this.findOne(s => s.bookId === Number(bookId)); }
};

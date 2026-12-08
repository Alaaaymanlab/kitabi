/* RentalModule / Logic — RentalService (FR-36..40, FR-73). Uses InventoryModule and NotificationModule.
 * Figure 2.8: reserve one rental copy → set the due date → save the rental → commit the reservation.
 * "Overdue" and the late fee are computed when the data is read, through the Clock (C-5, AS-21).
 */
window.K = window.K || {};

K.RentalService = class RentalService {
  constructor(c) { this.c = c; this.repo = c.repos.rentals; }

  periods() { return this.c.settings.get().rentalPeriods; }
  /** the rental price is for 7 days; longer periods cost proportionally */
  feeFor(bookId, days) { return Math.round(this.c.inventory.prices(bookId).rental * days / 7); }

  /** FR-36 */
  rent(token, v) {
    const u = this.c.auth.requireUser(token);
    if (u.role !== 'Customer') throw new K.AccessDenied('Only customers can rent books.');
    const days = parseInt(v.days, 10);
    if (!this.periods().includes(days)) throw new K.AppError('Choose a rental period: ' + this.periods().join(', ') + ' days.');
    const address = this.c.repos.addresses.findById(v.addressId);
    if (!address || address.userId !== u.id) { const e = new K.AppError('Choose a delivery address (add one in My account first).'); e.field = 'addressId'; throw e; }
    const active = this.repo.forCustomer(u.id).filter(r => r.bookId === Number(v.bookId) && r.status === 'Active');
    if (active.length) throw new K.AppError('You already have an active rental of this book.');

    return this.c.ds.transaction(() => {
      const key = K.util.uid('rent');
      let reservation;
      try { reservation = this.c.inventory.reserve(v.bookId, 1, 'rental', key); }
      catch (e) { if (e.code === 'OUT_OF_STOCK') throw new K.AppError('Sorry, no rental copy of this book is available now.'); throw e; }
      const start = this.c.clock.now();
      const rental = this.repo.insert({
        id: K.util.uid('rt'), customerId: u.id, bookId: Number(v.bookId), title: v.title || '', days,
        price: this.feeFor(v.bookId, days), paymentMethod: 'Cash on Delivery',
        startDate: start.toISOString(), dueDate: K.util.addDays(start, days).toISOString(),
        returnedDate: null, lateFee: 0, status: 'Active',
        address: { label: address.label, city: address.city, street: address.street, phone: address.phone },
      });
      this.c.inventory.commit([reservation], 'Rental ' + rental.id);
      this.c.notifications.notifyUser(u.id, 'You rented "' + rental.title + '" until ' + rental.dueDate.slice(0, 10) + '.', 'rental', '#/rentals');
      return rental;
    });
  }

  /** FR-38 / FR-39 — computed on read */
  computed(r) {
    const now = this.c.clock.now();
    const fee = this.c.settings.get().lateFeePerDay;
    if (r.status === 'Returned' || r.status === 'Cancelled') return Object.assign({}, r, { state: r.status, daysLate: r.daysLate || 0 });
    const daysLate = Math.max(0, K.util.daysBetween(r.dueDate, now));
    const daysLeft = K.util.daysBetween(now, r.dueDate);
    return Object.assign({}, r, { state: daysLate > 0 ? 'Overdue' : 'Active', daysLate, daysLeft, lateFee: daysLate * fee });
  }

  /** FR-37 — also creates the in-app reminders (FR-56) */
  mine(token) {
    const u = this.c.auth.requireUser(token);
    const list = this.repo.forCustomer(u.id).map(r => this.computed(r)).sort((a, b) => b.startDate.localeCompare(a.startDate));
    this.remind(u.id, list);
    return list;
  }
  remind(userId, list) {
    list.forEach(r => {
      if (r.state === 'Overdue') this.c.notifications.notifyUser(userId, '"' + r.title + '" is overdue. A late fee of ' + this.c.settings.get().lateFeePerDay + ' EGP per day applies.', 'rental', '#/rentals', 'overdue-' + r.id);
      else if (r.state === 'Active' && r.daysLeft <= 2) this.c.notifications.notifyUser(userId, 'Reminder: return "' + r.title + '" by ' + r.dueDate.slice(0, 10) + '.', 'rental', '#/rentals', 'due-' + r.id);
    });
  }
  /** called when a customer opens the app, so reminders appear without background jobs */
  refreshReminders(token) {
    const u = this.c.auth.verifyToken(token);
    if (u && u.role === 'Customer') this.remind(u.id, this.repo.forCustomer(u.id).map(r => this.computed(r)));
  }

  /** FR-73 */
  adminList(token, filter) {
    this.c.auth.requireRole(token, 'Admin', 'view rentals');
    return this.repo.all().map(r => {
      const x = this.computed(r); const u = this.c.repos.users.findById(r.customerId);
      return Object.assign(x, { customerName: u ? u.name : '?' });
    }).filter(r => !filter || filter === 'all' || r.state === filter).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  /** FR-40 — closes the rental and puts the copy back in stock */
  recordReturn(token, id) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'record returns');
    const r = this.repo.findById(id);
    if (!r) throw new K.AppError('Rental not found.');
    if (r.status !== 'Active') throw new K.AppError('This rental is already closed.');
    const x = this.computed(r);
    return this.c.ds.transaction(() => {
      const saved = this.repo.update(id, { status: 'Returned', returnedDate: this.c.clock.now().toISOString(), lateFee: x.lateFee, daysLate: x.daysLate });
      this.c.inventory.putBack(r.bookId, 1, 'rental', 'Rental ' + r.id + ' returned');
      this.c.audit.log(admin.id, 'Recorded return of "' + r.title + '"' + (x.lateFee ? ' with late fee ' + x.lateFee + ' EGP' : ''), true);
      this.c.notifications.notifyUser(r.customerId, 'We received "' + r.title + '". Thank you!' + (x.lateFee ? ' Late fee: ' + x.lateFee + ' EGP.' : ''), 'rental', '#/rentals');
      return saved;
    });
  }
};

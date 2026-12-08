/* AccountModule / Data — UserRepository and AddressRepository. */
window.K = window.K || {};

K.UserRepository = class UserRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'users'); }
  findByEmail(email) { const e = (email || '').trim().toLowerCase(); return this.findOne(u => u.email === e); }
  customers() { return this.find(u => u.role === 'Customer'); }
  admins() { return this.find(u => u.role === 'Admin'); }
};

K.AddressRepository = class AddressRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'addresses'); }
  forUser(userId) { return this.find(a => a.userId === userId); }
};

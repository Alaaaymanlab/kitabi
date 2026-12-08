/* AccountModule / Logic — AuthProvider interface, AuthService and AccountService.
 *
 * AuthProvider interface (NFR-MO-02, ASR-4):
 *   authenticate(email, password) -> token string
 *   verifyToken(token)            -> UserModel or null
 * MockAuthProvider is the simulated Phase 1 version (C-3); ServerAuthProvider is the target version.
 */
window.K = window.K || {};

K.MockAuthProvider = class MockAuthProvider {
  constructor(userRepo, clock) { this.users = userRepo; this.clock = clock; this.secret = 'kitabi-demo-secret'; }
  sign(payload) { return K.sha256(this.secret + '.' + payload); }
  authenticate(email, password) {
    const user = this.users.findByEmail(email);
    if (!user || K.hashPassword(password, user.salt) !== user.passwordHash) return null;
    const payload = btoa(unescape(encodeURIComponent(JSON.stringify({
      uid: user.id, role: user.role, exp: this.clock.now().getTime() + 8 * 60 * 60 * 1000,
    }))));
    return payload + '.' + this.sign(payload);
  }
  /** stateless check: every request carries the token (NFR-SC-02, DD-3) */
  verifyToken(token) {
    if (!token || token.indexOf('.') < 0) return null;
    const [payload, sig] = token.split('.');
    if (this.sign(payload) !== sig) return null;
    let data; try { data = JSON.parse(decodeURIComponent(escape(atob(payload)))); } catch (e) { return null; }
    if (data.exp < this.clock.now().getTime()) return null;
    const user = this.users.findById(data.uid);
    return user && !user.disabled ? user : null;
  }
};

K.ServerAuthProvider = class ServerAuthProvider {
  constructor(apiClient) { this.api = apiClient; }
  authenticate() { throw new K.AppError('ServerAuthProvider needs the real backend.'); }
  verifyToken() { return null; }
};

K.AuthService = class AuthService {
  constructor(userRepo, provider, clock, audit) {
    this.users = userRepo; this.provider = provider; this.clock = clock; this.audit = audit;
  }
  static publicUser(u) { if (!u) return null; const { passwordHash, salt, resetCode, ...rest } = u; return rest; }

  checkPassword(p) {
    if (!p || p.length < 8 || !/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) {
      const e = new K.AppError('Password must be at least 8 characters with letters and numbers.'); e.field = 'password'; throw e;
    }
  }

  /** FR-08 */
  register({ name, email, phone, password, confirm }) {
    const err = (field, msg) => { const e = new K.AppError(msg); e.field = field; throw e; };
    if (!name || name.trim().length < 3) err('name', 'Enter your full name.');
    if (!K.util.isEmail(email)) err('email', 'Enter a valid email address.');
    if (phone && !K.util.isEgyptPhone(phone)) err('phone', 'Phone must be an Egyptian mobile number like 01012345678.');
    this.checkPassword(password);
    if (password !== confirm) err('confirm', 'Passwords do not match.');
    if (this.users.findByEmail(email)) err('email', 'An account with this email already exists.');
    const salt = K.util.uid('s');
    const user = this.users.insert({
      name: name.trim(), email: email.trim().toLowerCase(), phone: phone || '', role: 'Customer',
      salt, passwordHash: K.hashPassword(password, salt), failedAttempts: 0, lockedUntil: null,
      createdAt: this.clock.now().toISOString(),
    });
    return K.AuthService.publicUser(user);
  }

  /** FR-09 with brute-force protection (NFR-SE-04): 5 wrong attempts lock the account for 15 minutes */
  login(email, password) {
    const user = this.users.findByEmail(email);
    const now = this.clock.now().getTime();
    if (user && user.lockedUntil && new Date(user.lockedUntil).getTime() > now) {
      const mins = Math.ceil((new Date(user.lockedUntil).getTime() - now) / 60000);
      throw new K.AppError('Account locked after 5 failed attempts. Try again in ' + mins + ' minute(s).');
    }
    const token = this.provider.authenticate(email, password);
    if (!token) {
      if (user) {
        const attempts = (user.failedAttempts || 0) + 1;
        const patch = { failedAttempts: attempts };
        if (attempts >= 5) { patch.lockedUntil = new Date(now + 15 * 60000).toISOString(); patch.failedAttempts = 0; }
        this.users.update(user.id, patch);
        if (attempts >= 5) throw new K.AppError('Account locked for 15 minutes after 5 failed attempts.');
      }
      throw new K.AppError('Wrong email or password.');
    }
    this.users.update(user.id, { failedAttempts: 0, lockedUntil: null });
    return { token, user: K.AuthService.publicUser(user) };
  }

  /** FR-10 — tokens are stateless, so logging out just drops the token on the client */
  logout() { return true; }

  verifyToken(token) { return this.provider.verifyToken(token); }
  currentUser(token) { return K.AuthService.publicUser(this.verifyToken(token)); }
  hasRole(token, role) { const u = this.verifyToken(token); return !!u && u.role === role; }

  requireUser(token) {
    const u = this.verifyToken(token);
    if (!u) throw new K.AccessDenied('Please log in first.');
    return u;
  }
  /** Authorize Actors (FR-81, NFR-SE-01): every admin operation is checked here and logged */
  requireRole(token, role, action) {
    const u = this.verifyToken(token);
    if (!u || u.role !== role) {
      this.audit.log(u ? u.id : null, 'DENIED: ' + (action || 'admin operation'), false);
      throw new K.AccessDenied('Only ' + role + ' users can ' + (action || 'do this') + '.');
    }
    return u;
  }

  /** FR-11 — no e-mail service (C-6), so the code is shown on screen as a simulated e-mail */
  requestPasswordReset(email) {
    const user = this.users.findByEmail(email);
    if (!user) { const e = new K.AppError('No account uses this email.'); e.field = 'email'; throw e; }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.users.update(user.id, { resetCode: code, resetExpires: K.util.addDays(this.clock.now(), 1 / 48).toISOString() });
    return code;
  }
  resetPassword(email, code, password, confirm) {
    const user = this.users.findByEmail(email);
    if (!user || !user.resetCode || user.resetCode !== String(code).trim()) { const e = new K.AppError('The reset code is not correct.'); e.field = 'code'; throw e; }
    if (new Date(user.resetExpires) < this.clock.now()) throw new K.AppError('The reset code expired. Ask for a new one.');
    this.checkPassword(password);
    if (password !== confirm) { const e = new K.AppError('Passwords do not match.'); e.field = 'confirm'; throw e; }
    const salt = K.util.uid('s');
    this.users.update(user.id, { salt, passwordHash: K.hashPassword(password, salt), resetCode: null, resetExpires: null, failedAttempts: 0, lockedUntil: null });
    return true;
  }
};

K.AccountService = class AccountService {
  constructor(userRepo, addressRepo, auth, audit) { this.users = userRepo; this.addresses = addressRepo; this.auth = auth; this.audit = audit; }

  /** FR-12 */
  updateProfile(token, { name, phone }) {
    const u = this.auth.requireUser(token);
    if (!name || name.trim().length < 3) { const e = new K.AppError('Enter your full name.'); e.field = 'name'; throw e; }
    if (phone && !K.util.isEgyptPhone(phone)) { const e = new K.AppError('Phone must be like 01012345678.'); e.field = 'phone'; throw e; }
    return K.AuthService.publicUser(this.users.update(u.id, { name: name.trim(), phone: phone || '' }));
  }
  changePassword(token, current, password, confirm) {
    const u = this.auth.requireUser(token);
    if (K.hashPassword(current, u.salt) !== u.passwordHash) { const e = new K.AppError('Current password is wrong.'); e.field = 'current'; throw e; }
    this.auth.checkPassword(password);
    if (password !== confirm) { const e = new K.AppError('Passwords do not match.'); e.field = 'confirm'; throw e; }
    const salt = K.util.uid('s');
    this.users.update(u.id, { salt, passwordHash: K.hashPassword(password, salt) });
  }

  /* ---- addresses FR-13..15, data ownership NFR-SE-02 ---- */
  listAddresses(token) { const u = this.auth.requireUser(token); return this.addresses.forUser(u.id); }
  validateAddress(a) {
    const err = (f, m) => { const e = new K.AppError(m); e.field = f; throw e; };
    if (!a.label || !a.label.trim()) err('label', 'Give the address a name, e.g. Home.');
    if (!a.city || !a.city.trim()) err('city', 'Enter the city.');
    if (!a.street || a.street.trim().length < 5) err('street', 'Enter the street and building.');
    if (!K.util.isEgyptPhone(a.phone)) err('phone', 'Phone must be like 01012345678.');
  }
  addAddress(token, a) {
    const u = this.auth.requireUser(token); this.validateAddress(a);
    return this.addresses.insert({ userId: u.id, label: a.label.trim(), city: a.city.trim(), street: a.street.trim(), phone: a.phone });
  }
  ownAddress(token, id) {
    const u = this.auth.requireUser(token);
    const a = this.addresses.findById(id);
    if (!a || a.userId !== u.id) throw new K.AccessDenied('You can only change your own addresses.');
    return a;
  }
  editAddress(token, id, a) { this.ownAddress(token, id); this.validateAddress(a); return this.addresses.update(id, { label: a.label.trim(), city: a.city.trim(), street: a.street.trim(), phone: a.phone }); }
  deleteAddress(token, id) { this.ownAddress(token, id); this.addresses.remove(id); }

  /** FR-77 — admin views basic customer information (no password data) */
  customers(token) {
    this.auth.requireRole(token, 'Admin', 'view customers');
    return this.users.customers().map(u => K.AuthService.publicUser(u));
  }
};

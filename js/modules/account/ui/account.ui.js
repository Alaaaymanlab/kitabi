/* AccountModule / UI — LoginScreen, RegisterScreen, ForgotPasswordScreen, ProfileScreen,
   AddressFormWidget, CustomersScreen (admin). */
window.K = window.K || {};
K.modules.account = K.modules.account || {};

K.modules.account.ui = (function () {
  const { h, field, formData, toast, guard, go, clearErrors } = K.ui;

  function afterLogin(result, next) {
    K.session.set(result.token);
    const merged = K.app.cart.mergeGuestCart(result.token);            // FR-23
    toast('Welcome, ' + result.user.name.split(' ')[0] + '!' + (merged ? ' Your cart was saved to your account.' : ''), 'ok');
    go(next || (result.user.role === 'Admin' ? '/admin' : '/'));
  }

  function LoginScreen(params, query) {
    const form = h('form.card.narrow', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => afterLogin(K.app.auth.login(v.email, v.password), query.next), form);
    } },
      h('h1', 'Log in'),
      field('Email', h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true })),
      field('Password', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true })),
      h('button.btn.primary.block', { type: 'submit' }, 'Log in'),
      h('p.row-between', h('a', { href: '#/forgot' }, 'Forgot your password?'), h('a', { href: '#/register' }, 'Create an account')),
      h('div.demo-box', h('strong', 'Demo accounts'),
        h('div', 'Admin: admin@kitabi.com / Admin@123'),
        h('div', 'Customer: sara@kitabi.com / Sara@1234'),
        h('div', 'Customer: omar@kitabi.com / Omar@1234')));
    return form;
  }

  function RegisterScreen() {
    const form = h('form.card.narrow', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => {
        K.app.auth.register(v);
        toast('Your account is ready.', 'ok');
        afterLogin(K.app.auth.login(v.email, v.password));
      }, form);
    } },
      h('h1', 'Create an account'),
      field('Full name', h('input', { name: 'name', autocomplete: 'name' })),
      field('Email', h('input', { name: 'email', type: 'email', autocomplete: 'email' })),
      field('Mobile (optional)', h('input', { name: 'phone', inputmode: 'tel', placeholder: '01012345678' })),
      field('Password', h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), '8+ characters with letters and numbers'),
      field('Confirm password', h('input', { name: 'confirm', type: 'password', autocomplete: 'new-password' })),
      h('button.btn.primary.block', { type: 'submit' }, 'Register'),
      h('p', 'Already have an account? ', h('a', { href: '#/login' }, 'Log in')));
    return form;
  }

  function ForgotPasswordScreen() {
    const wrap = h('div.card.narrow');
    const step1 = h('form', { onsubmit: e => {
      e.preventDefault(); clearErrors(step1);
      const v = formData(step1);
      guard(() => {
        const code = K.app.auth.requestPasswordReset(v.email);
        K.ui.modal('Simulated e-mail', h('div', h('p', 'Kitabi has no e-mail service in Phase 1 (C-6), so the message is shown here:'),
          h('div.mail', h('p', 'Your password reset code is:'), h('h2', code), h('p.muted', 'It is valid for 30 minutes.'))), [{ label: 'OK', kind: 'primary', onClick: () => {} }]);
        step2.elements.email.value = v.email; step2.hidden = false; step1.hidden = true;
      }, step1);
    } },
      h('h1', 'Reset your password'), h('p.muted', 'Enter your email and we will send you a reset code.'),
      field('Email', h('input', { name: 'email', type: 'email' })),
      h('button.btn.primary.block', { type: 'submit' }, 'Send reset code'));
    const step2 = h('form', { hidden: true, onsubmit: e => {
      e.preventDefault(); clearErrors(step2);
      const v = formData(step2);
      guard(() => { K.app.auth.resetPassword(v.email, v.code, v.password, v.confirm); toast('Password changed. You can log in now.', 'ok'); go('/login'); }, step2);
    } },
      h('h1', 'Choose a new password'),
      h('input', { type: 'hidden', name: 'email' }),
      field('Reset code', h('input', { name: 'code', inputmode: 'numeric' })),
      field('New password', h('input', { name: 'password', type: 'password' })),
      field('Confirm password', h('input', { name: 'confirm', type: 'password' })),
      h('button.btn.primary.block', { type: 'submit' }, 'Change password'));
    wrap.append(step1, step2);
    return wrap;
  }

  /** AddressFormWidget — add or edit (FR-13, FR-14) */
  function AddressFormWidget(address, onSaved) {
    const a = address || {};
    const form = h('form.address-form', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => {
        if (a.id) K.app.account.editAddress(K.session.token, a.id, v); else K.app.account.addAddress(K.session.token, v);
        toast('Address saved.', 'ok'); onSaved();
      }, form);
    } },
      h('div.grid2',
        field('Name', h('input', { name: 'label', value: a.label || '', placeholder: 'Home, Work…' })),
        field('City', h('input', { name: 'city', value: a.city || '' })),
        field('Street and building', h('input', { name: 'street', value: a.street || '' })),
        field('Phone', h('input', { name: 'phone', value: a.phone || '', placeholder: '01012345678' }))),
      h('button.btn.primary', { type: 'submit' }, a.id ? 'Save changes' : 'Add address'));
    return form;
  }

  function ProfileScreen() {
    const u = K.requireLogin(); if (!u) return null;
    const token = K.session.token;
    const page = h('div.page');
    function draw() {
      page.innerHTML = '';
      const me = K.session.user();
      const profile = h('form.card', { onsubmit: e => {
        e.preventDefault(); clearErrors(profile);
        guard(() => { K.app.account.updateProfile(token, formData(profile)); toast('Profile updated.', 'ok'); K.shell.update(''); }, profile);
      } },
        h('h2', 'My profile'),
        h('div.grid2',
          field('Full name', h('input', { name: 'name', value: me.name })),
          field('Mobile', h('input', { name: 'phone', value: me.phone || '' }))),
        h('p.muted', 'Email: ' + me.email + ' · Role: ' + me.role),
        h('button.btn.primary', { type: 'submit' }, 'Save profile'));
      const pw = h('form.card', { onsubmit: e => {
        e.preventDefault(); clearErrors(pw);
        const v = formData(pw);
        guard(() => { K.app.account.changePassword(token, v.current, v.password, v.confirm); toast('Password changed.', 'ok'); pw.reset(); }, pw);
      } },
        h('h2', 'Change password'),
        h('div.grid3',
          field('Current password', h('input', { name: 'current', type: 'password' })),
          field('New password', h('input', { name: 'password', type: 'password' })),
          field('Confirm', h('input', { name: 'confirm', type: 'password' }))),
        h('button.btn', { type: 'submit' }, 'Change password'));
      page.append(h('h1', 'My account'),
        me.role === 'Customer' ? h('div.chips', h('a.chip', { href: '#/orders' }, '📦 My orders'), h('a.chip', { href: '#/rentals' }, '⏰ My rentals'),
          h('a.chip', { href: '#/my-listings' }, '📗 My used-book listings'), h('a.chip', { href: '#/wishlist' }, '♥ Wishlist'), h('a.chip', { href: '#/notifications' }, '🔔 Notifications')) : null,
        profile);
      if (me.role === 'Customer') {
        const list = K.app.account.listAddresses(token);
        const box = h('div.card', h('h2', 'Delivery addresses'),
          list.length ? h('div.addr-list', list.map(a => h('div.addr',
            h('div', h('strong', a.label), h('div', a.street + ', ' + a.city), h('div.muted', a.phone)),
            h('div.actions',
              h('button.btn.small', { onclick: () => K.ui.modal('Edit address', AddressFormWidget(a, () => { document.querySelector('.modal-back').remove(); draw(); })) }, 'Edit'),
              h('button.btn.small.danger', { onclick: () => K.ui.confirm('Delete address', 'Delete "' + a.label + '"?', () => { guard(() => { K.app.account.deleteAddress(token, a.id); toast('Address deleted.'); draw(); }); }, 'Delete') }, 'Delete'))))) : h('p.muted', 'No addresses yet.'),
          h('h3', 'Add an address'), AddressFormWidget(null, draw));
        page.append(box);
      }
      page.append(pw);
    }
    draw();
    return page;
  }

  /** FR-77 */
  function CustomersScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const list = K.app.account.customers(token);
    const orders = K.app.orders.all(token);
    return h('div.page', K.modules.admin.ui.adminTabs('customers'), h('h1', 'Customers'),
      K.ui.table(['Name', 'Email', 'Mobile', 'Joined', 'Orders'], list.map(c => [c.name, c.email, c.phone || '—', K.ui.date(c.createdAt), String(orders.filter(o => o.customerId === c.id).length)])));
  }

  function routes() {
    K.ui.route('/login', LoginScreen);
    K.ui.route('/register', RegisterScreen);
    K.ui.route('/forgot', ForgotPasswordScreen);
    K.ui.route('/account', ProfileScreen);
    K.ui.route('/admin/customers', CustomersScreen);
  }
  return { routes, AddressFormWidget };
})();

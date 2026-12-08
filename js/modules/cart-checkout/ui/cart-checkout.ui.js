/* CartCheckoutModule / UI — CartScreen, CartItemWidget, CheckoutScreen, OrderConfirmationScreen
   (FR-16..30). Checkout takes 3 steps: address → payment → review (NFR-US-02). */
window.K = window.K || {};
K.modules.cartCheckout = K.modules.cartCheckout || {};

K.modules.cartCheckout.ui = (function () {
  const { h, money, toast, guard, go, field, formData, clearErrors, select } = K.ui;
  const state = { coupon: '' };            // CartViewModel: the coupon typed by the user

  function CartItemWidget(l, token) {
    return h('div.list-row' + (l.outOfStock ? '.out' : ''),
      K.ui.cover(l.cover, l.title, l.author, l.bookId, 'mini'),
      h('div.grow',
        h('a', { href: '#/book/' + l.bookId, dir: 'auto' }, h('strong', l.title)),
        h('div.muted', { dir: 'auto' }, l.author),
        h('div', l.kind === 'used' ? K.ui.badge('Used · ' + l.condition, 'amber') : K.ui.badge('New', 'green'), ' ', money(l.unitPrice)),
        l.outOfStock ? h('div.err-text', l.available === 0 ? 'Out of stock — remove it to continue.' : 'Only ' + l.available + ' left — lower the quantity.') : null),
      l.kind === 'used' ? h('span.muted', 'Qty 1') : h('input.qty', { type: 'number', min: 1, value: l.quantity, 'aria-label': 'Quantity',
        onchange: e => guard(() => { K.app.cart.setQuantity(token, l.key, e.target.value); K.ui.render(); }) || K.ui.render() }),
      h('strong.line-total', money(l.lineTotal)),
      h('button.icon-btn', { 'aria-label': 'Remove', onclick: () => { K.app.cart.remove(token, l.key); toast('Removed from cart.'); K.ui.render(); } }, '✕'));
  }

  function totalsBox(s) {
    return h('div.totals',
      h('div.row-between', h('span', 'Subtotal'), h('span', money(s.subtotal))),
      s.discount ? h('div.row-between.ok-text', h('span', 'Discount (' + s.coupon + ')'), h('span', '− ' + money(s.discount))) : null,
      h('div.row-between', h('span', 'Delivery'), h('span', s.deliveryFee ? money(s.deliveryFee) : 'Free')),
      h('div.row-between.total', h('span', 'Total'), h('span', money(s.total))));
  }

  function CartScreen() {
    const token = K.session.token;
    const s = K.app.cart.summary(token, state.coupon);
    K.shell.update('/cart');
    if (!s.lines.length) return h('div.page', h('h1', 'Your cart'), K.ui.empty('Your cart is empty.', h('a.btn.primary', { href: '#/books' }, 'Browse books')));
    const free = K.app.settings.get().freeDeliveryFrom;
    return h('div.page.with-side.right',
      h('div', h('h1', 'Your cart'), h('div.list', s.lines.map(l => CartItemWidget(l, token))),
        !K.session.user() ? h('p.muted', 'Your cart is kept in this browser. Log in and it will be saved to your account.') : null),
      h('div.card.summary',
        h('h2', 'Order summary'),
        K.modules.coupon.ui.CouponInputWidget(state.coupon, s.couponError, code => { state.coupon = code; K.ui.render(); }),
        totalsBox(s),
        s.deliveryFee ? h('p.muted.small', 'Free delivery for orders of ' + money(free) + ' or more.') : null,
        h('button.btn.primary.block', { disabled: s.hasOutOfStock, onclick: () => {
          if (!K.session.user()) { toast('Log in to check out. Your cart will be kept.'); go('/login?next=/checkout'); return; }
          go('/checkout');
        } }, 'Checkout')));
  }

  /** three steps on one page: 1 address, 2 payment, 3 review and place the order */
  function CheckoutScreen() {
    if (!K.requireLogin('Customer')) return K.deniedView();
    const token = K.session.token;
    let s = K.app.cart.summary(token, state.coupon);
    if (!s.lines.length) { go('/cart'); return null; }
    const addresses = K.app.account.listAddresses(token);
    let checkoutKey = K.app.checkout.newCheckoutKey();       // one key per checkout attempt (ASR-3)
    const cardAvailable = K.app.payments.isCardAvailable();   // Degradation (AS-08)
    const cardWidget = K.modules.payment.ui.PaymentFormWidget();
    const form = h('form.checkout');

    const step1 = h('section.card.step', h('h2', h('span.step-no', '1'), 'Delivery address'),
      addresses.length ? h('div.radio-list', addresses.map((a, i) => h('label.radio-card',
        h('input', { type: 'radio', name: 'addressId', value: a.id, checked: i === 0 }),
        h('span', h('strong', a.label), h('br'), a.street + ', ' + a.city, h('br'), h('span.muted', a.phone))))) : h('p.err-text', 'Add your delivery address above first.'));
    // the address form is a form of its own, so it sits outside the checkout form
    const newAddress = h('details.card', { open: !addresses.length }, h('summary', addresses.length ? 'Add another delivery address' : 'Add your delivery address'),
      K.modules.account.ui.AddressFormWidget(null, () => K.ui.render()));

    const cardBox = h('div', { hidden: true }, cardWidget);
    const step2 = h('section.card.step', h('h2', h('span.step-no', '2'), 'Payment'),
      h('div.radio-list',
        h('label.radio-card', h('input', { type: 'radio', name: 'paymentMethod', value: 'Cash on Delivery', checked: true, onchange: () => { cardBox.hidden = true; } }), h('span', h('strong', 'Cash on Delivery'), h('br'), h('span.muted', 'Pay when the books arrive.'))),
        cardAvailable ? h('label.radio-card', h('input', { type: 'radio', name: 'paymentMethod', value: 'Card', onchange: () => { cardBox.hidden = false; } }), h('span', h('strong', 'Credit / debit card'), h('br'), h('span.muted', 'Visa or Mastercard.')))
          : h('div.alert', 'Card payment is temporarily unavailable. You can still order with Cash on Delivery.')),
      cardBox);

    const placeBtn = h('button.btn.primary.block.big', { type: 'submit' }, 'Place order · ' + money(s.total));
    const step3 = h('section.card.step', h('h2', h('span.step-no', '3'), 'Review and place your order'),
      h('div.mini-lines', s.lines.map(l => h('div.row-between', h('span', { dir: 'auto' }, l.quantity + ' × ' + l.title + (l.kind === 'used' ? ' (used)' : '')), h('span', money(l.lineTotal))))),
      totalsBox(s), placeBtn);

    form.append(step1, step2, step3);
    form.addEventListener('submit', e => {
      e.preventDefault(); clearErrors(form);
      if (placeBtn.disabled) return;
      const v = formData(form);
      if (!v.addressId) { toast('Add or choose a delivery address.', 'error'); return; }
      placeBtn.disabled = true; placeBtn.textContent = 'Placing your order…';    // NFR-US-05 feedback; the key also protects us
      const done = () => { placeBtn.disabled = false; placeBtn.textContent = 'Place order · ' + money(s.total); };
      guard(() => {
        let cardToken = null;
        if (v.paymentMethod === 'Card') cardToken = cardWidget.tokenize(form);     // straight to the gateway
        const result = K.app.checkout.placeOrder(token, { checkoutKey, addressId: v.addressId, paymentMethod: v.paymentMethod, cardToken, couponCode: state.coupon });
        if (result.failed) {
          checkoutKey = K.app.checkout.newCheckoutKey();     // a retry is a new checkout
          K.ui.modal('Payment failed', h('div', h('p', result.message), h('p', 'Your order was not placed and the books were put back in stock. Your cart is unchanged.'), h('p.muted', 'Try the card again or choose Cash on Delivery.')), [{ label: 'OK', kind: 'primary', onClick: () => {} }]);
          done(); return;
        }
        state.coupon = '';
        toast(result.repeated ? 'This order was already placed.' : 'Order placed!', 'ok');
        go('/order-confirmed/' + result.order.id);
      }, form);
      if (placeBtn.disabled && location.hash.indexOf('/checkout') >= 0) done();
    });
    return h('div.page.narrow-wide', h('h1', 'Checkout'), newAddress, form);
  }

  /** FR-30 */
  function OrderConfirmationScreen(params) {
    if (!K.requireLogin()) return null;
    const o = K.app.orders.details(K.session.token, params.id);
    K.shell.update('/');
    return h('div.page.narrow-wide', h('div.card.center',
      h('div.big-icon', '✅'), h('h1', 'Thank you! Your order is confirmed.'),
      h('p', 'Order number ', h('strong', o.number)),
      h('p', 'Payment: ' + o.paymentMethod + ' — ' + o.paymentStatus + (o.paymentReference ? ' (ref. ' + o.paymentReference + ')' : '')),
      h('p', 'Total: ', h('strong', money(o.total))),
      h('p.muted', 'Delivery to ' + o.address.street + ', ' + o.address.city),
      h('div.actions.center', h('a.btn.primary', { href: '#/orders/' + o.id }, 'Track this order'), h('a.btn', { href: '#/books' }, 'Continue shopping'))));
  }

  function routes() {
    K.ui.route('/cart', CartScreen);
    K.ui.route('/checkout', CheckoutScreen);
    K.ui.route('/order-confirmed/:id', OrderConfirmationScreen);
  }
  return { routes };
})();

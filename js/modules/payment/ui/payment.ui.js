/* PaymentModule / UI — PaymentFormWidget: the card form. The card is sent straight to the gateway
   (tokenize) and only the returned token goes to Kitabi (Limit Exposure, AS-12, DD-6). */
window.K = window.K || {};
K.modules.payment = K.modules.payment || {};

K.modules.payment.ui = (function () {
  const { h, field } = K.ui;

  function PaymentFormWidget() {
    const fmt = e => { const d = e.target.value.replace(/\D/g, '').slice(0, 16); e.target.value = d.replace(/(.{4})/g, '$1 ').trim(); };
    const exp = e => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
    const box = h('div.card-form',
      field('Card number', h('input', { name: 'cardNumber', inputmode: 'numeric', autocomplete: 'off', placeholder: '4242 4242 4242 4242', oninput: fmt })),
      field('Name on card', h('input', { name: 'cardName', autocomplete: 'off' })),
      h('div.grid2',
        field('Expiry (MM/YY)', h('input', { name: 'cardExpiry', placeholder: '12/28', autocomplete: 'off', oninput: exp })),
        field('CVV', h('input', { name: 'cardCvv', inputmode: 'numeric', maxlength: 3, autocomplete: 'off' }))),
      h('p.muted.small', '🔒 Card details go directly to the payment gateway. Kitabi never stores or logs your card number.'));
    /** returns a gateway token for the card typed in this widget */
    box.tokenize = function (form) {
      const v = K.ui.formData(form);
      return K.app.gateway.tokenize({ number: v.cardNumber, name: v.cardName, expiry: v.cardExpiry, cvv: v.cardCvv });
    };
    box.clear = function () { box.querySelectorAll('input').forEach(i => { i.value = ''; }); };
    return box;
  }

  return { PaymentFormWidget };
})();

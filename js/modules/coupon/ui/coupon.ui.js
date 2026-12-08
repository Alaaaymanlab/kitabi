/* CouponModule / UI — CouponInputWidget and CouponsScreen (FR-24, FR-74..76). */
window.K = window.K || {};
K.modules.coupon = K.modules.coupon || {};

K.modules.coupon.ui = (function () {
  const { h, money, toast, guard, field, formData, clearErrors, select, badge } = K.ui;

  /** onApply(code) is called with the code, or '' to remove it */
  function CouponInputWidget(current, error, onApply) {
    const input = h('input', { name: 'coupon', placeholder: 'Coupon code', value: current || '', style: 'text-transform:uppercase' });
    return h('div.coupon',
      h('div.field' + (error ? '.invalid' : ''), h('label', 'Coupon'),
        h('div.qty-row', input,
          current && !error ? h('button.btn', { type: 'button', onclick: () => onApply('') }, 'Remove') : h('button.btn', { type: 'button', onclick: () => onApply(input.value.trim().toUpperCase()) }, 'Apply')),
        h('small.error-msg', error || ''),
        current && !error ? h('small.ok-text', 'Coupon ' + current + ' applied.') : null));
  }

  function couponForm(c, onSaved) {
    c = c || { type: 'percent' };
    const form = h('form', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => { if (c.id) K.app.coupons.edit(K.session.token, c.id, v); else K.app.coupons.create(K.session.token, v); toast('Coupon saved.', 'ok'); onSaved(); }, form);
    } },
      h('div.grid3',
        field('Code', h('input', { name: 'code', value: c.code || '', style: 'text-transform:uppercase' })),
        field('Discount type', select('type', [{ value: 'percent', label: 'Percent (%)' }, { value: 'fixed', label: 'Fixed amount (EGP)' }], c.type)),
        field('Value', h('input', { name: 'value', type: 'number', min: 1, value: c.value || '' }))),
      h('div.grid3',
        field('Valid from', h('input', { name: 'validFrom', type: 'date', value: c.validFrom || '' })),
        field('Valid until', h('input', { name: 'validUntil', type: 'date', value: c.validUntil || '' })),
        field('Usage limit', h('input', { name: 'usageLimit', type: 'number', min: 1, value: c.usageLimit || 100 }))),
      field('Minimum subtotal (EGP, optional)', h('input', { name: 'minSubtotal', type: 'number', min: 0, value: c.minSubtotal || 0 })),
      h('button.btn.primary', { type: 'submit' }, c.id ? 'Save coupon' : 'Create coupon'));
    return form;
  }

  function CouponsScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const list = K.app.coupons.list(token);
    const today = K.app.clock.now().toISOString().slice(0, 10);
    return h('div.page', K.modules.admin.ui.adminTabs('coupons'),
      h('h1', 'Coupons'),
      h('div.card', h('h2', 'Create a coupon'), couponForm(null, () => K.ui.render())),
      K.ui.table(['Code', 'Discount', 'Valid', 'Used', 'Status', ''], list.map(c => {
        const expired = c.validUntil < today;
        return [h('strong', c.code), c.type === 'percent' ? c.value + '%' : money(c.value) + (c.minSubtotal ? ' (min ' + money(c.minSubtotal) + ')' : ''),
          c.validFrom + ' → ' + c.validUntil, c.usedCount + ' / ' + c.usageLimit,
          !c.active ? badge('Inactive', 'grey') : expired ? badge('Expired', 'red') : badge('Active', 'green'),
          h('div.actions',
            h('button.btn.small', { onclick: () => K.ui.modal('Edit coupon ' + c.code, couponForm(c, () => { document.querySelector('.modal-back').remove(); K.ui.render(); })) }, 'Edit'),
            h('button.btn.small', { onclick: () => guard(() => { K.app.coupons.setActive(token, c.id, !c.active); toast(c.active ? 'Coupon deactivated.' : 'Coupon activated.'); K.ui.render(); }) }, c.active ? 'Deactivate' : 'Activate'))];
      })));
  }

  function routes() { K.ui.route('/admin/coupons', CouponsScreen); }
  return { routes, CouponInputWidget };
})();

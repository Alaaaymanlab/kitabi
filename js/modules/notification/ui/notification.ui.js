/* NotificationModule / UI — NotificationCenterScreen (FR-56). The badge in the header is
   NotificationBadgeWidget (drawn by the page shell). */
window.K = window.K || {};
K.modules.notification = K.modules.notification || {};

K.modules.notification.ui = (function () {
  const { h } = K.ui;
  const icons = { order: '📦', rental: '⏰', listing: '📗', wishlist: '♥', stock: '⚠', info: 'ℹ' };

  function NotificationCenterScreen() {
    if (!K.requireLogin()) return null;
    const token = K.session.token;
    const list = K.app.notifications.list(token);
    const page = h('div.page.narrow-wide',
      h('div.row-between', h('h1', 'Notifications'),
        list.some(n => !n.read) ? h('button.btn.small', { onclick: () => { K.app.notifications.markAllRead(token); K.ui.render(); } }, 'Mark all as read') : null),
      list.length ? h('div.list', list.map(n => h('a.list-row.notif' + (n.read ? '' : '.unread'), {
        href: n.link || '#/notifications', onclick: () => K.app.notifications.markRead(token, n.id) },
        h('span.notif-icon', icons[n.type] || 'ℹ'),
        h('div.grow', h('div.i18n', { dir: 'auto' }, n.message), h('div.muted.small', K.ui.dateTime(n.createdAt)))))) :
        K.ui.empty('No notifications yet.'));
    return page;
  }

  function routes() { K.ui.route('/notifications', NotificationCenterScreen); }
  return { routes };
})();

/* NotificationModule / Logic — in-app notification center (FR-56, C-6). Uses no other module. */
window.K = window.K || {};

K.NotificationService = class NotificationService {
  constructor(c) { this.c = c; this.repo = c.repos.notifications; }

  notifyUser(userId, message, type, link, key) {
    // `key` avoids sending the same reminder twice (reminders are computed on read, C-5)
    if (key && this.repo.findOne(n => n.userId === userId && n.key === key)) return null;
    return this.repo.insert({ id: K.util.uid('n'), userId, message, type: type || 'info', link: link || '', key: key || null, read: false, createdAt: this.c.clock.now().toISOString() });
  }
  notifyAdmins(message, type, link) {
    this.c.repos.users.admins().forEach(a => this.notifyUser(a.id, message, type, link));
  }
  list(token) {
    const u = this.c.auth.requireUser(token);
    return this.repo.forUser(u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  unreadCount(token) {
    const u = this.c.auth.verifyToken(token);
    return u ? this.repo.forUser(u.id).filter(n => !n.read).length : 0;
  }
  markRead(token, id) {
    const u = this.c.auth.requireUser(token);
    const n = this.repo.findById(id);
    if (n && n.userId === u.id) this.repo.update(id, { read: true });
  }
  markAllRead(token) {
    const u = this.c.auth.requireUser(token);
    this.repo.forUser(u.id).filter(n => !n.read).forEach(n => this.repo.update(n.id, { read: true }));
  }
};

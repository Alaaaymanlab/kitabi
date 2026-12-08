/* NotificationModule / Data — NotificationRepository. */
window.K = window.K || {};

K.NotificationRepository = class NotificationRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'notifications'); }
  forUser(userId) { return this.find(n => n.userId === userId); }
};

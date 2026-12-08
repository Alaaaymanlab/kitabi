/* ReviewModule / UI — ReviewListWidget, ReviewFormWidget, StarRatingWidget, ReviewModerationScreen. */
window.K = window.K || {};
K.modules.review = K.modules.review || {};

K.modules.review.ui = (function () {
  const { h, toast, guard, field, formData, clearErrors } = K.ui;

  function StarRatingWidget(name) {
    const input = h('input', { type: 'hidden', name, value: '' });
    const stars = [1, 2, 3, 4, 5].map(n => h('button.star-btn', { type: 'button', 'aria-label': n + ' star' + (n > 1 ? 's' : ''), onclick: () => {
      input.value = n; stars.forEach((s, i) => s.classList.toggle('on', i < n));
    } }, '★'));
    return h('div.star-input', stars, input);
  }

  function ReviewFormWidget(book, onDone) {
    const form = h('form.card', { onsubmit: e => {
      e.preventDefault(); clearErrors(form);
      const v = formData(form);
      guard(() => { K.app.reviews.add(K.session.token, book.id, v.rating, v.comment, book.title); toast('Thank you for your review!', 'ok'); onDone(); }, form);
    } },
      h('h3', 'Rate and review this book'),
      field('Your rating', StarRatingWidget('rating')),
      field('Your review (optional)', h('textarea', { name: 'comment', rows: 3, dir: 'auto', maxlength: 1000 })),
      h('button.btn.primary', { type: 'submit' }, 'Post review'));
    return form;
  }

  function ReviewListWidget(bookId) {
    const list = K.app.reviews.list(bookId);
    return list.length ? h('div.reviews', list.map(r => h('div.review',
      h('div.row-between', h('strong', r.customerName), h('span.muted.small', K.ui.date(r.createdAt))),
      K.ui.stars(r.rating), h('span.badge.green', 'Verified purchase'),
      r.comment ? h('p', { dir: 'auto' }, r.comment) : null))) : h('p.muted', 'No reviews yet.');
  }

  /** used by BookDetailsScreen */
  function ReviewSection(book) {
    const box = h('section.card');
    const draw = () => {
      box.innerHTML = '';
      const avg = K.app.reviews.average(book.id);
      const can = K.app.reviews.canReview(K.session.token, book.id);
      box.append(h('h2', 'Reviews ', K.ui.stars(avg.average, avg.count)),
        can.allowed ? ReviewFormWidget(book, draw) : h('p.muted.small', can.reason),
        ReviewListWidget(book.id));
    };
    draw();
    return box;
  }

  /** FR-55 */
  function ReviewModerationScreen() {
    if (!K.requireLogin('Admin')) return K.deniedView();
    const token = K.session.token;
    const list = K.app.reviews.allForAdmin(token);
    return h('div.page', K.modules.admin.ui.adminTabs('reviews'), h('h1', 'Reviews'),
      K.ui.table(['Book', 'Customer', 'Rating', 'Review', 'Date', 'Status', ''], list.map(r => [
        h('a', { href: '#/book/' + r.bookId, dir: 'auto' }, r.bookTitle || ('#' + r.bookId)), r.customerName, K.ui.stars(r.rating), h('span', { dir: 'auto' }, r.comment || '—'), K.ui.date(r.createdAt),
        r.hidden ? K.ui.badge('Hidden', 'grey') : K.ui.badge('Shown', 'green'),
        h('button.btn.small', { onclick: () => guard(() => { K.app.reviews.setHidden(token, r.id, !r.hidden); toast(r.hidden ? 'Review shown.' : 'Review hidden.'); K.ui.render(); }) }, r.hidden ? 'Show' : 'Hide')])));
  }

  function routes() { K.ui.route('/admin/reviews', ReviewModerationScreen); }
  return { routes, ReviewSection };
})();

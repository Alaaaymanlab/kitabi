/* WishlistModule / UI — WishlistButtonWidget and WishlistScreen (FR-46..50). */
window.K = window.K || {};
K.modules.wishlist = K.modules.wishlist || {};

K.modules.wishlist.ui = (function () {
  const { h, money, toast, guard } = K.ui;

  function WishlistButtonWidget(book) {
    const token = K.session.token;
    const btn = h('button.btn.block.wish');
    const paint = () => { const on = K.app.wishlist.has(token, book.id); btn.textContent = on ? '♥ In your wishlist' : '♡ Add to wishlist'; btn.classList.toggle('on', on); };
    btn.onclick = () => {
      if (!K.session.user()) { toast('Log in to use the wishlist.'); K.ui.go('/login?next=' + encodeURIComponent('/book/' + book.id)); return; }
      guard(() => {
        if (K.app.wishlist.has(token, book.id)) { K.app.wishlist.remove(token, book.id); toast('Removed from wishlist.'); }
        else { K.app.wishlist.add(token, book); toast('Added to wishlist. We will tell you when the price drops or it is back in stock.', 'ok'); }
        paint();
      });
    };
    paint();
    return btn;
  }

  function WishlistScreen() {
    if (!K.requireLogin('Customer')) return K.deniedView();
    const token = K.session.token;
    const list = K.app.wishlist.list(token);
    K.shell.update('/wishlist');
    return h('div.page', h('h1', 'My wishlist'),
      list.length ? h('div.list', list.map(w => h('div.list-row',
        K.ui.cover(w.cover, w.title, w.author, w.bookId, 'mini'),
        h('div.grow', h('a', { href: '#/book/' + w.bookId, dir: 'auto' }, h('strong', w.title)), h('div.muted', { dir: 'auto' }, w.author),
          h('div', money(w.price), ' · ', w.available > 0 ? h('span.ok-text', 'In stock') : h('span.err-text', 'Out of stock'))),
        h('div.actions',
          w.available > 0 ? h('button.btn.small.primary', { onclick: () => guard(() => { K.app.wishlist.moveToCart(token, w.bookId); toast('Moved to cart.', 'ok'); K.ui.render(); }) }, 'Move to cart') : null,
          h('button.btn.small', { onclick: () => guard(() => { K.app.wishlist.remove(token, w.bookId); toast('Removed.'); K.ui.render(); }) }, 'Remove'))))) :
        K.ui.empty('Your wishlist is empty.', h('a.btn', { href: '#/books' }, 'Browse books')));
  }

  function routes() { K.ui.route('/wishlist', WishlistScreen); }
  return { routes, WishlistButtonWidget };
})();

/* SharedModule / UI — common widgets: element builder, toast, modal, money, cover image,
   star rating, form helpers and the hash router. */
window.K = window.K || {};

K.ui = (function () {
  /** h('div.card#id', {onclick}, child, child...) — tiny element builder */
  function h(tag, attrs) {
    const m = tag.match(/^([a-z0-9]+)?([#.][^]*)?$/i) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([#.])([^#.]+)/g, (_, t, v) => { if (t === '#') el.id = v; else el.classList.add(v); });
    let children = Array.prototype.slice.call(arguments, 2);
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { children.unshift(attrs); attrs = null; }
    if (attrs) Object.keys(attrs).forEach(k => {
      const v = attrs[k];
      if (v == null || v === false) return;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') String(v).split(' ').filter(Boolean).forEach(c => el.classList.add(c));
      else if (k === 'style') el.setAttribute('style', v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && k !== 'list' && k !== 'form') { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
      else el.setAttribute(k, v === true ? '' : v);
    });
    (function add(list) {
      list.forEach(c => {
        if (c == null || c === false) return;
        if (Array.isArray(c)) add(c);
        else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
      });
    })(children);
    return el;
  }

  function money(n) { return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-EG') + ' EGP'; }
  const loc = () => (K.i18n && K.i18n.lang === 'ar') ? 'ar-EG' : 'en-GB';
  function date(d) { return d ? new Date(d).toLocaleDateString(loc(), { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; }
  function dateTime(d) { return d ? new Date(d).toLocaleString(loc(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'; }

  function toast(message, kind) {
    let box = document.getElementById('toasts');
    if (!box) { box = h('div#toasts'); document.body.appendChild(box); }
    const t = h('div.toast' + (kind ? '.' + kind : ''), { role: 'status' }, message);
    box.appendChild(t);
    setTimeout(() => t.classList.add('hide'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  function modal(title, body, actions) {
    const back = h('div.modal-back', { onclick: e => { if (e.target === back) close(); } });
    function close() { back.remove(); }
    const box = h('div.modal', { role: 'dialog', 'aria-label': title },
      h('div.modal-head', h('h3', title), h('button.icon-btn', { onclick: close, 'aria-label': 'Close' }, '✕')),
      h('div.modal-body', body),
      actions && actions.length ? h('div.modal-actions', actions.map(a =>
        h('button.btn' + (a.kind ? '.' + a.kind : ''), { onclick: () => { if (a.onClick(close) !== false) close(); } }, a.label))) : null);
    back.appendChild(box); document.body.appendChild(back);
    return close;
  }
  function confirm(title, text, onYes, yesLabel) {
    modal(title, h('p', text), [{ label: 'Cancel', onClick: () => {} }, { label: yesLabel || 'Yes', kind: 'primary', onClick: onYes }]);
  }

  /* Book cover with a generated fallback when the image file is missing */
  const palette = ['#2c3e50', '#8e44ad', '#2980b9', '#16a085', '#c0392b', '#d35400', '#273746', '#78281f'];
  function placeholderCover(title, author, seed) {
    const bg = palette[(seed || 0) % palette.length];
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="${bg}"/>
      <rect x="9" y="9" width="182" height="282" fill="none" stroke="#fff" stroke-width="1.5"/>
      <foreignObject x="18" y="70" width="164" height="150"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#fff;font:bold 19px sans-serif;text-align:center" dir="auto">${esc(title)}</div></foreignObject>
      <foreignObject x="18" y="235" width="164" height="40"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#eee;font:13px sans-serif;text-align:center" dir="auto">${esc(author)}</div></foreignObject></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function cover(src, title, author, seed, cls) {
    const img = h('img.cover' + (cls ? '.' + cls : ''), { alt: 'Cover of ' + title, loading: 'lazy' });
    // local file → official cover online (Open Library, by ISBN) → generated cover
    const alt = K.coverAlt && K.coverAlt[src];
    img.onerror = () => {
      if (alt && img.src.indexOf('openlibrary') < 0) { img.src = alt; return; }
      img.onerror = null; img.src = placeholderCover(title, author, seed);
    };
    img.src = src || placeholderCover(title, author, seed);
    return img;
  }

  function stars(value, count) {
    const v = Math.round(Number(value) || 0);
    return h('span.stars', { title: (value ? Number(value).toFixed(1) : 'No') + ' rating' },
      '★★★★★'.slice(0, v), h('span.off', '★★★★★'.slice(0, 5 - v)),
      count != null ? h('span.muted', ' (' + count + ')') : null);
  }

  /** form field: label + input; returns wrapper. Inputs can be read with formData(form). */
  function field(label, input, hint) {
    const id = input.id || ('f' + Math.random().toString(36).slice(2, 8));
    input.id = id;
    return h('div.field', h('label', { for: id }, label), input, hint ? h('small.muted', hint) : null, h('small.error-msg'));
  }
  function formData(form) {
    const out = {};
    Array.prototype.forEach.call(form.elements, el => {
      if (!el.name) return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  }
  /** shows a message next to one field without clearing the others (NFR-US-03) */
  function fieldError(form, name, message) {
    const el = form.elements[name];
    if (!el) { toast(message, 'error'); return; }
    const wrap = el.closest('.field');
    if (wrap) { wrap.classList.add('invalid'); wrap.querySelector('.error-msg').textContent = message; }
    el.focus();
  }
  function clearErrors(form) {
    form.querySelectorAll('.field.invalid').forEach(f => { f.classList.remove('invalid'); f.querySelector('.error-msg').textContent = ''; });
  }
  /** runs an action and turns errors into messages: AppError(field) -> next to the field */
  function guard(fn, form) {
    try { return fn(); }
    catch (e) {
      if (e instanceof K.AppError) {
        if (form && e.field) fieldError(form, e.field, e.message); else toast(e.message, 'error');
      } else { console.error(e); toast('Something went wrong: ' + e.message, 'error'); }
      return undefined;
    }
  }
  function select(name, options, value, extra) {
    return h('select', Object.assign({ name }, extra || {}), options.map(o =>
      h('option', { value: o.value, selected: String(o.value) === String(value) }, o.label)));
  }
  function badge(text, kind) { return h('span.badge' + (kind ? '.' + kind : ''), text); }
  function empty(text, action) { return h('div.empty', h('p', text), action || null); }
  function table(headers, rows) {
    return h('div.table-wrap', h('table', h('thead', h('tr', headers.map(x => h('th', x)))),
      h('tbody', rows.length ? rows.map(r => h('tr', r.map(c => h('td', c)))) : h('tr', h('td', { colSpan: headers.length }, h('span.muted', 'Nothing here yet.'))))));
  }

  /** reads an image file and shrinks it so it fits in browser storage */
  function readImage(file, maxSize) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new K.AppError('Choose an image file (JPG or PNG).'));
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxSize || 400) / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = () => reject(new K.AppError('This image could not be read.'));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- hash router ---------- */
  const routes = [];
  function route(pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ re, keys, handler });
  }
  function parse() {
    const raw = location.hash.slice(1) || '/';
    const [path, qs] = raw.split('?');
    const query = {};
    (qs || '').split('&').filter(Boolean).forEach(p => { const [k, v] = p.split('='); query[decodeURIComponent(k)] = decodeURIComponent((v || '').replace(/\+/g, ' ')); });
    return { path, query };
  }
  function go(path) { if (location.hash === '#' + path) render(); else location.hash = path; }
  let beforeRender = null;
  function onBeforeRender(fn) { beforeRender = fn; }
  function render() {
    const { path, query } = parse();
    const main = document.getElementById('main');
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) {
        const params = {}; r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]));
        if (beforeRender) beforeRender(path);
        main.innerHTML = '';
        const view = guard(() => r.handler(params, query));
        if (view) main.appendChild(view);
        window.scrollTo(0, 0);
        return;
      }
    }
    main.innerHTML = ''; main.appendChild(empty('Page not found.', h('a.btn', { href: '#/' }, 'Go home')));
  }
  window.addEventListener('hashchange', render);

  return { h, readImage, money, date, dateTime, toast, modal, confirm, cover, placeholderCover, stars, field, formData, fieldError, clearErrors, guard, select, badge, empty, table, route, go, render, parse, onBeforeRender };
})();

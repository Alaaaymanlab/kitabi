/* CatalogModule / Logic — CatalogService: browse, search, filters, details (FR-01..07, FR-45, FR-53)
 * and admin management of books, categories and authors (FR-57..65).
 * Search results are cached (Maintain Multiple Copies of Data, ASR-5); the cache is cleared
 * whenever the admin changes a book, a price or stock (DD-10).
 */
window.K = window.K || {};

K.CatalogService = class CatalogService {
  constructor(c) { this.c = c; this.cache = new Map(); this.cacheVersion = -1; }
  get books() { return this.c.repos.books; }
  get categories() { return this.c.repos.categories; }
  get authors() { return this.c.repos.authors; }
  clearCache() { this.cache.clear(); }

  /** everything a book card needs, read once per request instead of once per book (ASR-5) */
  lookups() {
    const map = (rows) => { const m = {}; rows.forEach(r => { m[r.id] = r; }); return m; };
    return {
      authors: map(this.authors.all()), categories: map(this.categories.all()),
      stock: this.c.inventory.snapshot(), ratings: this.c.reviews.averagesByBook(), used: this.c.usedBooks.approvedByTitle(),
    };
  }

  /** one book with everything a screen needs */
  view(book, lk) {
    lk = lk || this.lookups();
    const author = lk.authors[book.authorId];
    const category = lk.categories[book.categoryId];
    const st = lk.stock[book.id] || { salePrice: 0, rentalPrice: 0, saleAvailable: 0, rentalAvailable: 0 };
    const rating = lk.ratings[book.id] || { average: 0, count: 0 };
    const used = lk.used[K.util.normalize(book.title)] || [];
    return {
      id: book.id, title: book.title, author: author ? author.name : 'Unknown', authorId: book.authorId,
      category: category ? category.name : '', categoryId: book.categoryId, language: book.language,
      isbn: book.isbn, year: book.year, description: book.description, cover: book.cover, hidden: !!book.hidden,
      salePrice: st.salePrice, rentalPrice: st.rentalPrice, saleAvailable: st.saleAvailable, rentalAvailable: st.rentalAvailable,
      rating: rating.average, ratingCount: rating.count,
      usedCount: used.length, usedFrom: used.length ? Math.min.apply(null, used.map(l => l.askingPrice)) : null,
    };
  }

  /**
   * FR-01..06: q (title or author), categoryId, minPrice, maxPrice, condition (new|used), language, sort
   * Answers from the cache first, like Figure 2.6.
   */
  search(query) {
    const q = Object.assign({ q: '', categoryId: '', minPrice: '', maxPrice: '', condition: '', language: '', sort: 'title' }, query || {});
    const key = JSON.stringify(q);
    this.c.inventory.releaseExpired();
    // any write to the data store makes cached results stale (DD-10: refreshed when data changes)
    if (this.cacheVersion !== this.c.ds.version) { this.cache.clear(); this.cacheVersion = this.c.ds.version; }
    if (this.cache.has(key)) return this.cache.get(key);
    const lk = this.lookups();
    const text = K.util.normalize(q.q);
    let books = this.books.visible();
    if (text) books = books.filter(b => K.util.normalize(b.title).includes(text) || K.util.normalize((lk.authors[b.authorId] || {}).name).includes(text));
    if (q.categoryId) books = books.filter(b => String(b.categoryId) === String(q.categoryId));
    if (q.language) books = books.filter(b => b.language === q.language);
    let list = books.map(b => this.view(b, lk));
    if (q.condition === 'used') list = list.filter(b => b.usedCount > 0);
    if (q.condition === 'new') list = list.filter(b => b.saleAvailable > 0 || b.rentalAvailable > 0);
    const priceOf = b => (q.condition === 'used' && b.usedFrom != null) ? b.usedFrom : b.salePrice;
    if (q.minPrice !== '' && q.minPrice != null) list = list.filter(b => priceOf(b) >= Number(q.minPrice));
    if (q.maxPrice !== '' && q.maxPrice != null) list = list.filter(b => priceOf(b) <= Number(q.maxPrice));
    const sorts = {
      title: (a, b) => a.title.localeCompare(b.title),
      priceAsc: (a, b) => priceOf(a) - priceOf(b),
      priceDesc: (a, b) => priceOf(b) - priceOf(a),
      rating: (a, b) => b.rating - a.rating,
      newest: (a, b) => (b.year || 0) - (a.year || 0),
    };
    list.sort(sorts[q.sort] || sorts.title);
    this.cache.set(key, list);
    return list;
  }

  /** FR-07 */
  details(id, token) {
    const b = this.books.findById(id);
    if (!b) throw new K.AppError('Book not found.');
    if (b.hidden && !this.c.auth.hasRole(token, 'Admin')) throw new K.AppError('This book is no longer available.');
    return this.view(b, this.lookups());
  }

  listCategories() {
    const counts = {};
    this.books.visible().forEach(b => { counts[b.categoryId] = (counts[b.categoryId] || 0) + 1; });
    return this.categories.all().map(cat => Object.assign({}, cat, { count: counts[cat.id] || 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  listAuthors() { return this.authors.all().sort((a, b) => a.name.localeCompare(b.name)); }

  /* ---------------- admin: books (FR-57..59) ---------------- */
  adminList(token, q) {
    this.c.auth.requireRole(token, 'Admin', 'manage books');
    const t = K.util.normalize(q || '');
    const lk = this.lookups();
    return this.books.all().filter(b => !t || K.util.normalize(b.title).includes(t)).map(b => this.view(b, lk));
  }
  validateBook(v) {
    const err = (f, m) => { const e = new K.AppError(m); e.field = f; throw e; };
    if (!v.title || !v.title.trim()) err('title', 'Enter the title.');
    if (!this.authors.findById(v.authorId)) err('authorId', 'Choose the author.');
    if (!this.categories.findById(v.categoryId)) err('categoryId', 'Choose the category.');
    if (!v.description || v.description.trim().length < 10) err('description', 'Write a short description (10 characters or more).');
    if (v.isbn && !/^(97[89])?\d{9}[\dX]$/.test(v.isbn.replace(/-/g, ''))) err('isbn', 'ISBN must have 10 or 13 digits.');
  }
  addBook(token, v) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'add books');
    this.validateBook(v);
    if (!(Number(v.salePrice) > 0)) { const e = new K.AppError('Sale price must be more than 0.'); e.field = 'salePrice'; throw e; }
    if (!(Number(v.rentalPrice) > 0)) { const e = new K.AppError('Rental price must be more than 0.'); e.field = 'rentalPrice'; throw e; }
    return this.c.ds.transaction(() => {
      const book = this.books.insert({
        title: v.title.trim(), authorId: Number(v.authorId), categoryId: Number(v.categoryId), language: v.language || 'English',
        isbn: (v.isbn || '').replace(/-/g, ''), year: Number(v.year) || null, description: v.description.trim(),
        cover: v.cover || '', hidden: false, createdAt: this.c.clock.now().toISOString(),
      });
      this.c.inventory.createStock(book.id, Object.assign({}, v, { title: book.title }));
      this.c.inventory.addMovement(book.id, 'initial stock', (Number(v.saleCopies) || 0) + (Number(v.rentalCopies) || 0), 'Book added');
      this.c.audit.log(admin.id, 'Added book #' + book.id + ' "' + book.title + '"', true);
      this.clearCache();
      return book;
    });
  }
  editBook(token, id, v) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'edit books');
    this.validateBook(v);
    const patch = { title: v.title.trim(), authorId: Number(v.authorId), categoryId: Number(v.categoryId), language: v.language,
      isbn: (v.isbn || '').replace(/-/g, ''), year: Number(v.year) || null, description: v.description.trim() };
    if (v.cover) patch.cover = v.cover;
    const book = this.books.update(id, patch);
    this.c.inventory.renameStock(id, book.title);
    this.c.audit.log(admin.id, 'Edited book #' + id, true);
    this.clearCache();
    return book;
  }
  /** FR-59 soft delete: the book is hidden, its orders and history stay */
  setHidden(token, id, hidden) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'hide books');
    this.books.update(id, { hidden: !!hidden });
    this.c.audit.log(admin.id, (hidden ? 'Hid' : 'Showed') + ' book #' + id, true);
    this.clearCache();
  }

  /* ---------------- admin: categories (FR-60..62) ---------------- */
  saveCategory(token, id, name, language) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'manage categories');
    if (!name || !name.trim()) { const e = new K.AppError('Enter the category name.'); e.field = 'name'; throw e; }
    const dup = this.categories.findOne(x => K.util.normalize(x.name) === K.util.normalize(name) && String(x.id) !== String(id));
    if (dup) { const e = new K.AppError('This category already exists.'); e.field = 'name'; throw e; }
    const row = id ? this.categories.update(id, { name: name.trim(), language }) : this.categories.insert({ name: name.trim(), language });
    this.c.audit.log(admin.id, (id ? 'Edited' : 'Added') + ' category "' + row.name + '"', true);
    this.clearCache();
    return row;
  }
  deleteCategory(token, id) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'delete categories');
    const used = this.books.find(b => String(b.categoryId) === String(id)).length;
    if (used) throw new K.AppError('This category has ' + used + ' book(s). Move them to another category first.');
    this.categories.remove(id);
    this.c.audit.log(admin.id, 'Deleted category #' + id, true);
    this.clearCache();
  }

  /* ---------------- admin: authors (FR-63..65) ---------------- */
  saveAuthor(token, id, name) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'manage authors');
    if (!name || name.trim().length < 2) { const e = new K.AppError('Enter the author name.'); e.field = 'name'; throw e; }
    const row = id ? this.authors.update(id, { name: name.trim() }) : this.authors.insert({ name: name.trim() });
    this.c.audit.log(admin.id, (id ? 'Edited' : 'Added') + ' author "' + row.name + '"', true);
    this.clearCache();
    return row;
  }
  deleteAuthor(token, id) {
    const admin = this.c.auth.requireRole(token, 'Admin', 'delete authors');
    const used = this.books.find(b => String(b.authorId) === String(id)).length;
    if (used) throw new K.AppError('This author has ' + used + ' book(s) in the catalog, so they cannot be deleted.');
    this.authors.remove(id);
    this.c.audit.log(admin.id, 'Deleted author #' + id, true);
    this.clearCache();
  }
};

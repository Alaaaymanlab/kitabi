/* CatalogModule / Data — BookRepository, CategoryRepository, AuthorRepository. */
window.K = window.K || {};

K.BookRepository = class BookRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'books'); }
  visible() { return this.find(b => !b.hidden); }
};
K.CategoryRepository = class CategoryRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'categories'); }
};
K.AuthorRepository = class AuthorRepository extends K.BaseRepository {
  constructor(ds) { super(ds, 'authors'); }
};

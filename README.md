# Kitabi — Online Bookstore (كتابي)

Kitabi is an online bookstore for **buying new books, renting books for 7, 14 or 30 days, and buying or selling used copies**, with an admin panel for the catalog, stock, orders, coupons and reports. The interface works in **English and Arabic** (right-to-left).

Team project for **CSE4203 Principles of Software Architecture** — College of Computing and Information Technology (South Valley), 2026.

**Live site:** https://alaaaymanlab.github.io/kitabi/

## Team

| Member | ID |
| --- | --- |
| Noor Ahmed | 231008837 |
| Alaa Ayman | 231008852 |
| Asmaa Khaled | 231008854 |
| Asmaa Hassan | 231008700 |

Supervised by Dr. Walid Mohamed Rabae Abdel Moaz and Eng. Ahmed Mahmoud Hassan Tony.

## Features

- **Customers:** register and log in, search and filter books, book details and reviews, cart with coupons, checkout in three steps (card or cash on delivery), order tracking and cancellation, rentals with due dates and late fees, selling used books, wishlist with price-drop and back-in-stock alerts, notifications.
- **Admin:** dashboard, books, categories and authors, prices and stock, order status, rentals, used-book approval, coupons, customers, sales / rental / stock reports, settings, audit log.
- **Arabic / English** switch in the header.

## Architecture

The code follows the architecture in the Phase 3 document, with the same module and class names as the diagrams:

- **14 modules**, each with `ui/`, `logic/` and `data/` layers: `js/modules/<module>/`.
- **SharedModule:** `js/shared/` (DataSource, AuditLogger, Clock, EventBus, UI kit, Arabic dictionary).
- **Composition root:** `js/app.js` chooses the implementations (DataSource, AuthProvider, PaymentGateway) by configuration.
- **Backend:** `server/server.js` — a Node.js server that stores all data in a **SQLite** database.

| How it is opened | Where the data is kept |
| --- | --- |
| From the server (`npm start`) | SQLite database, shared by every device |
| GitHub Pages or `index.html` opened directly | The browser's local storage (prototype mode) |

The site detects the mode by itself; switching between them changes only the `DataSource` class (ASR-1, ADR-04).

## Run it with the database

Needs [Node.js](https://nodejs.org/en/download) 22.13 or newer (no other packages).

```
npm start
```

Then open:

- Site: http://localhost:3000
- Database tables: http://localhost:3000/db
- Automated tests: http://localhost:3000/tests.html

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@kitabi.com | Admin@123 |
| Customer | sara@kitabi.com | Sara@1234 |
| Customer | omar@kitabi.com | Omar@1234 |

Test card: `4242 4242 4242 4242`, any future expiry date and any 3-digit CVV.

## Tests

`tests.html` runs 30 automated tests (stock consistency, duplicate checkout, payment failure, access control, rentals, used books and more) with an in-memory data source, a test clock and a mock payment gateway.

## Book covers

The 30 cover images are in `assets/covers/` (`01.jpg` to `30.jpg`). `tools/covers/fetch_covers.py` downloads them again if needed.

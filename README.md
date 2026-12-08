# Kitabi — كتابي (Phase 3 prototype — عربي / English)

متجر كتب أونلاين: شراء، وإيجار، وبيع كتب مستعملة. المشروع مكتوب بـ HTML/CSS/JavaScript من غير framework، وماشي على نفس الـ architecture اللي في الـ Phase 2 document.

## إزاي تشغّليه

1. فكّي الضغط.
2. دبل كليك على `get_covers.bat`: بينسخ الأغلفة لو موجودة في `Pictures\book_library_35`، ولو مش موجودة بينزلها من النت في `assets\covers`، وبعدين بيفتح `covers-check.html` عشان تراجعي كل غلاف مع اسم كتابه.
3. افتحي `index.html` بالـ Chrome أو الـ Edge (دبل كليك). مش محتاج server ولا تسطيب.

لو صورة غلاف مش موجودة، الموقع بيجرب غلاف الكتاب من Open Library (للكتب الإنجليزي لو فيه نت)، ولو مفيش بيعمل غلاف بديل فيه اسم الكتاب والمؤلف.

## اللغة: عربي و English

زرار **عربي / English** فوق في الـ header بيقلب الموقع كله، والاختيار بيتحفظ في الـ browser.
العربي بيتعرض من اليمين للشمال (RTL).
أسماء الكتب نفسها مش بتتترجم، الترجمة للواجهة بس (`js/shared/ui/i18n.js`).

## الحسابات التجريبية

| الدور | الإيميل | الباسورد |
|---|---|---|
| Admin | admin@kitabi.com | Admin@123 |
| Customer (عندها order اتسلّم، فتقدر تعمل review) | sara@kitabi.com | Sara@1234 |
| Customer (عنده rental متأخر) | omar@kitabi.com | Omar@1234 |

كارت تجريبي للدفع: `4242 4242 4242 4242`، وأي تاريخ في المستقبل، وأي CVV من 3 أرقام.

الداتا بتتحفظ في الـ browser (localStorage) بدل الـ database (C-2). زرار **Reset demo data** تحت في الصفحة بيرجّع الداتا التجريبية من الأول.

## الـ architecture في الكود

الكود متقسم بالظبط زي Figure 2.2: كل module ليه فولدر، وجواه الـ layers:

```
js/
  shared/                 SharedModule: DataSource, BaseRepository, Clock, AuditLogger, Settings, UI kit
  modules/
    account/  catalog/  review/  cart-checkout/  payment/  coupon/  order/
    wishlist/  inventory/  rental/  used-books/  notification/  admin/
       ui/      ← Presentation  (screens و widgets)
       logic/   ← Business Logic (services)
       data/    ← Data Access   (repositories)
    payment/external/  ← External Integration (PaymentGateway)
  app.js                  composition root: بيربط الـ modules ببعض ويختار الـ implementations
```

- **Defer Binding (ASR-1):** في `js/app.js` فيه `K.config`، ومنه بنختار الـ DataSource والـ AuthProvider والـ PaymentGateway. التحويل للـ backend الحقيقي = تغيير التلات سطور دول بس.
- **Use an Intermediary:** كل الـ services بتوصل للداتا عن طريق repositories، والـ repositories بتقرا من الـ DataSource interface بس.
- **Encapsulate (ASR-2):** الـ `InventoryService` هو الوحيد اللي بيغيّر الـ stock، بـ reserve ثم commit أو release.
- **Idempotent checkout (ASR-3):** كل checkout ليه `checkoutKey`، ولو الطلب اتبعت مرتين بيرجّع نفس الـ order.
- **Authorize Actors + Audit Trail (ASR-4):** كل عملية admin بتتشيك على الـ role جوه الـ service نفسه، مش في الـ UI بس، وبتتسجل في الـ Audit log.
- **Cache (ASR-5):** نتايج البحث بتتحفظ في cache، والـ cache بيتمسح لوحده لما أي داتا تتغير.
- **Degradation (AS-08):** لو الـ payment gateway واقع، الدفع بالكارت بيختفي والـ Cash on Delivery شغال عادي.
- **Publish-Subscribe (EventBus، ADR-08):** لما order يتلغى، الـ OrderService بيبعت event اسمه `order.cancelled`، والـ ListingService بيسمعه ويرجّع النسخة المستعملة للبيع، من غير ما الـ modules يكلموا بعض مباشرة.
- **Clock و TestClock (AS-21):** الـ overdue والـ late fee والـ coupon expiry كلهم بيتحسبوا وقت القراية من الـ Clock (C-5).

## الـ Functional Requirements

| Module | الـ FRs |
|---|---|
| AccountModule | FR-08..15, FR-77, FR-81 |
| CatalogModule | FR-01..07, FR-45, FR-53..54, FR-57..65 |
| ReviewModule | FR-51..55 |
| CartCheckoutModule | FR-16..27, FR-30 |
| PaymentModule | FR-28..29 |
| CouponModule | FR-24, FR-74..76 |
| OrderModule | FR-31..35, FR-71..72 |
| WishlistModule | FR-46..50 |
| InventoryModule | FR-19..20, FR-27, FR-66..70 |
| RentalModule | FR-36..40, FR-73 |
| UsedBooksModule | FR-41..45 |
| NotificationModule | FR-48..49, FR-56 |
| AdminModule | FR-78..80 |

## الـ Automated tests

افتحي `tests.html`، أو دوسي **Automated tests** تحت في الصفحة. فيه 30 test بيشتغلوا بـ MemoryDataSource وTestClock وMockPaymentGateway، من غير browser storage ولا database (NFR-TE-01).

الـ tests بتغطي:
- **Reliability:** AS-22, AS-23, AS-24, NFR-RE-03..06
- **Security:** AS-10, AS-11, AS-12, NFR-SE-03, NFR-SE-04
- **Availability:** AS-08
- **Performance:** بحث في 10,000 كتاب في أقل من ثانية (NFR-PF-01)
- **FRs أساسية:** FR-19, FR-21, FR-23, FR-34, FR-40, FR-48, FR-51, FR-70, FR-41..45, وFR-44/events

كل الـ 30 test شغالين: **30/30 passed**.

## تجربة الحالات الخاصة

من **Admin → Settings** تقدري:
- تخلي الـ mock gateway يرفض الكارت، أو ياخد timeout، أو يقع خالص.
- تقدّمي "النهارده" كام يوم، عشان تشوفي الـ rentals المتأخرة والـ coupons المنتهية.

## الاختلافات اللي كانت بين الكود والـ document (اتصلحت في Phase 3)

1. سهم `CartCheckoutModule → UsedBooksModule` اتضاف في Figure 2.3.
2. علاقة `OrderModule → UsedBooksModule` اتشالت واتعملت بالـ EventBus بدلها (ADR-08).
3. جملة دفع الإيجار في Section 2.5.6 اتصلحت: رسوم الإيجار Cash on Delivery.

## رفع الموقع أونلاين (GitHub Pages)

ارفعي فولدر `kitabi` كله على repository في GitHub، وبعدين:
Settings → Pages → Branch: main → Save.
اللينك اللي هيطلع حطيه في Section 3.9 في الـ document.

## تشغيل الموقع بداتابيز حقيقية (Backend + SQLite)

الموقع يشتغل بطريقتين، ومن غير أي تغيير في الفيتشرز:

- **دبل كليك على index.html:** الداتا بتتحفظ في المتصفح بس.
- **من السيرفر:** الداتا بتتحفظ في داتابيز SQLite، وأي جهاز يفتح الموقع بيشوف نفس الداتا.

الموقع بيعرف لوحده هو مفتوح بأنهي طريقة.

**المطلوب مرة واحدة:**

سطبي Node.js نسخة LTS من:

https://nodejs.org/en/download

**التشغيل:**

افتحي cmd وادخلي فولدر kitabi:

```
cd /d "C:\Users\Alaa\Downloads\Kitabi_Implementation_v3\kitabi"
```

وشغلي السيرفر:

```
npm start
```

وافتحي الموقع من:

```
http://localhost:3000
```

ولو عايزة تشوفي الداتابيز نفسها والجداول اللي فيها:

```
http://localhost:3000/db
```

السيرفر بيكتب كمان لينك تقدري تفتحيه من أي موبايل أو لابتوب على نفس الواي فاي. وعشان تقفلي السيرفر دوسي Ctrl + C.

**ملف الداتابيز:**

```
server\kitabi.db
```

لو مسحتيه، الداتا التجريبية بترجع من الأول.

**الملفات:**

- `server/server.js`: السيرفر والداتابيز، من غير أي مكتبات خارجية.
- `js/shared/data/datasource.js`: الكلاس `DatabaseDataSource` اللي بيكلم السيرفر. ده الجزء الوحيد اللي اتغير، وده بالظبط اللي بيثبته ASR-1 وADR-04.
- `js/app.js`: سطر الإعدادات `dataSource: 'auto'`.

**لو اتنين اشتروا آخر نسخة من جهازين في نفس اللحظة:** السيرفر بيرفض التاني، وبيظهرله إن حد غيّر نفس الداتا ويحاول تاني (optimistic concurrency).

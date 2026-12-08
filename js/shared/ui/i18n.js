/* SharedModule / UI — Arabic / English interface (i18n).
 * The screens are written in English; when Arabic is chosen, every text the user sees is translated here
 * and the page switches to right-to-left. Book titles, authors, descriptions and names entered by users
 * are data, not interface text, so they are never translated (elements marked dir="auto").
 * Adding a third language = one more dictionary object (Variation point VP-5).
 */
window.K = window.K || {};

K.i18n = (function () {
  const KEY = 'kitabi.lang';
  let lang = 'en';
  try { lang = localStorage.getItem(KEY) || 'en'; } catch (e) { /* ignore */ }

  /* ---------------- exact phrases ---------------- */
  const AR = {
    // header, footer, navigation
    'Kitabi': 'كتابي', 'Search': 'بحث', 'Search books': 'البحث عن الكتب', 'Search by title or author…': 'ابحث باسم الكتاب أو المؤلف…',
    'Books': 'الكتب', 'Sell a book': 'بيع كتاب', '🛒 Cart': '🛒 السلة', '♡ Wishlist': '♡ المفضلة', '♥ Wishlist': '♥ المفضلة', 'Orders': 'الطلبات',
    'Rentals': 'الإيجارات', 'Admin dashboard': 'لوحة الإدارة', 'Log in': 'تسجيل الدخول', 'Log out': 'تسجيل الخروج', 'Register': 'إنشاء حساب',
    'Automated tests': 'الاختبارات الآلية', 'Reset demo data': 'إعادة البيانات التجريبية',
    'Kitabi — Phase 1 prototype (mock data). CSE4203 Principles of Software Architecture.': 'كتابي — نظام المرحلة الأولى (بيانات تجريبية). مقرر CSE4203 مبادئ معمارية البرمجيات.',
    'Kitabi needs JavaScript to run.': 'كتابي يحتاج JavaScript ليعمل.',
    'Close': 'إغلاق', 'Cancel': 'إلغاء', 'OK': 'حسنًا', 'Yes': 'نعم', 'Delete': 'حذف', 'Edit': 'تعديل', 'Save': 'حفظ', 'Remove': 'إزالة', 'Add': 'إضافة',
    'Apply': 'تطبيق', 'Clear': 'مسح', 'Filter': 'تصفية', 'Details': 'التفاصيل', 'Show': 'إظهار', 'Hide': 'إخفاء', 'Print': 'طباعة', 'Update': 'تحديث',
    'Nothing here yet.': 'لا يوجد شيء هنا بعد.', 'Nothing here.': 'لا يوجد شيء هنا.', 'Page not found.': 'الصفحة غير موجودة.', 'Go home': 'الرئيسية',
    'Access denied': 'غير مسموح بالدخول', 'This page is only for store staff. The attempt was logged.': 'هذه الصفحة لموظفي المتجر فقط. تم تسجيل المحاولة.',
    'Please log in first.': 'من فضلك سجّل الدخول أولًا.', 'Something went wrong: ': 'حدث خطأ: ',
    // home and catalog
    'Buy, rent or sell books': 'اشترِ أو استأجر أو بِع الكتب', 'New books, used copies at lower prices, and rentals for 7, 14 or 30 days.': 'كتب جديدة، ونسخ مستعملة بأسعار أقل، وإيجار لمدة 7 أو 14 أو 30 يومًا.',
    'Browse all books': 'تصفّح كل الكتب', 'Sell a used book': 'بِع كتابًا مستعملًا', 'Browse by category': 'تصفّح حسب التصنيف', 'Arabic books': 'كتب عربية', 'English books': 'كتب إنجليزية',
    'See all →': 'عرض الكل ←', 'All books': 'كل الكتب', 'Filters': 'التصفية', 'Category': 'التصنيف', 'All categories': 'كل التصنيفات', 'Language': 'اللغة',
    'Arabic and English': 'العربية والإنجليزية', 'Arabic': 'العربية', 'English': 'الإنجليزية', 'Condition': 'الحالة', 'New or used': 'جديد أو مستعمل', 'New': 'جديد', 'Used copies': 'نسخ مستعملة',
    'Min price': 'أقل سعر', 'Max price': 'أعلى سعر', 'Sort by': 'الترتيب حسب', 'Title': 'العنوان', 'Price: low to high': 'السعر: من الأقل للأعلى', 'Price: high to low': 'السعر: من الأعلى للأقل',
    'Rating': 'التقييم', 'Newest': 'الأحدث', 'Apply filters': 'تطبيق التصفية', 'No reviews': 'لا توجد تقييمات', 'Out of stock': 'نفدت الكمية', 'No rating': 'بدون تقييم',
    'No books match your search. Try another word or clear the filters.': 'لا توجد كتب تطابق البحث. جرّب كلمة أخرى أو امسح التصفية.', 'Clear filters': 'مسح التصفية',
    'Add to cart': 'أضف إلى السلة', 'Added to cart.': 'تمت الإضافة إلى السلة.', 'You are logged in as admin.': 'أنت مسجّل كمسؤول.', '♡ Add to wishlist': '♡ أضف إلى المفضلة', '♥ In your wishlist': '♥ في قائمتك المفضلة',
    'Rent this book': 'استأجر هذا الكتاب', 'No rental copy is available now.': 'لا توجد نسخة متاحة للإيجار الآن.', 'Rent': 'استئجار', 'Rental period': 'مدة الإيجار',
    'Used copies': 'نسخ مستعملة', 'No used copies right now.': 'لا توجد نسخ مستعملة حاليًا.', 'Sell yours': 'بِع نسختك', 'Used copy added to cart.': 'تمت إضافة النسخة المستعملة إلى السلة.',
    'Edit book': 'تعديل الكتاب', 'Stock': 'المخزون', 'This book is hidden from customers.': 'هذا الكتاب مخفي عن العملاء.', 'Quantity': 'الكمية', 'by': 'تأليف',
    // reviews
    'Reviews': 'التقييمات', 'Rate and review this book': 'قيّم هذا الكتاب واكتب رأيك', 'Your rating': 'تقييمك', 'Your review (optional)': 'رأيك (اختياري)', 'Post review': 'نشر التقييم',
    'No reviews yet.': 'لا توجد تقييمات بعد.', 'Verified purchase': 'شراء مؤكد', 'Thank you for your review!': 'شكرًا على تقييمك!',
    'Log in as a customer to review books you bought.': 'سجّل الدخول كعميل لتقييم الكتب التي اشتريتها.', 'You already reviewed this book.': 'لقد قيّمت هذا الكتاب من قبل.',
    'Only customers who bought and received this book can review it.': 'يمكن تقييم الكتاب فقط لمن اشتراه واستلمه.', 'Choose from 1 to 5 stars.': 'اختر من نجمة إلى 5 نجوم.',
    '1 star': 'نجمة واحدة', '2 stars': 'نجمتان', '3 stars': '3 نجوم', '4 stars': '4 نجوم', '5 stars': '5 نجوم', 'Shown': 'ظاهر', 'Review': 'التقييم',
    // wishlist
    'My wishlist': 'قائمتي المفضلة', 'In stock': 'متوفر', 'Move to cart': 'نقل إلى السلة', 'Moved to cart.': 'تم النقل إلى السلة.', 'Removed.': 'تمت الإزالة.',
    'Your wishlist is empty.': 'قائمتك المفضلة فارغة.', 'Browse books': 'تصفّح الكتب', 'Log in to use the wishlist.': 'سجّل الدخول لاستخدام المفضلة.',
    'Removed from wishlist.': 'تمت الإزالة من المفضلة.', 'Added to wishlist. We will tell you when the price drops or it is back in stock.': 'تمت الإضافة إلى المفضلة. سنخبرك عند انخفاض السعر أو عودة الكتاب للمخزون.',
    // cart and checkout
    'Your cart': 'سلة المشتريات', 'Your cart is empty.': 'سلتك فارغة.', 'Order summary': 'ملخص الطلب', 'Coupon': 'كوبون الخصم', 'Coupon code': 'كود الخصم', 'Subtotal': 'المجموع الفرعي',
    'Discount': 'الخصم', 'Delivery': 'التوصيل', 'Free': 'مجاني', 'Total': 'الإجمالي', 'Checkout': 'إتمام الشراء', 'Removed from cart.': 'تمت الإزالة من السلة.',
    'Your cart is kept in this browser. Log in and it will be saved to your account.': 'سلتك محفوظة في هذا المتصفح. سجّل الدخول لتُحفظ في حسابك.',
    'Log in to check out. Your cart will be kept.': 'سجّل الدخول لإتمام الشراء. سلتك ستبقى محفوظة.', 'Used': 'مستعمل', 'Qty 1': 'الكمية 1',
    'Out of stock — remove it to continue.': 'نفدت الكمية — احذفه للمتابعة.', 'Delivery address': 'عنوان التوصيل', 'Add another delivery address': 'إضافة عنوان توصيل آخر',
    'Add your delivery address': 'أضف عنوان التوصيل', 'Add your delivery address above first.': 'أضف عنوان التوصيل بالأعلى أولًا.', 'Payment': 'الدفع',
    'Cash on Delivery': 'الدفع عند الاستلام', 'Pay when the books arrive.': 'ادفع عند وصول الكتب.', 'Credit / debit card': 'بطاقة ائتمان / خصم', 'Visa or Mastercard.': 'فيزا أو ماستركارد.',
    'Card payment is temporarily unavailable. You can still order with Cash on Delivery.': 'الدفع بالبطاقة غير متاح مؤقتًا. يمكنك الطلب بالدفع عند الاستلام.',
    'Review and place your order': 'راجع طلبك وأكّده', 'Placing your order…': 'جارٍ تنفيذ طلبك…', 'Add or choose a delivery address.': 'أضف أو اختر عنوان التوصيل.',
    'Payment failed': 'فشل الدفع', 'Your order was not placed and the books were put back in stock. Your cart is unchanged.': 'لم يتم تنفيذ الطلب وأُعيدت الكتب للمخزون. سلتك كما هي.',
    'Try the card again or choose Cash on Delivery.': 'جرّب البطاقة مرة أخرى أو اختر الدفع عند الاستلام.', 'Order placed!': 'تم تنفيذ الطلب!', 'This order was already placed.': 'تم تنفيذ هذا الطلب من قبل.',
    'Thank you! Your order is confirmed.': 'شكرًا لك! تم تأكيد طلبك.', 'Track this order': 'تتبّع الطلب', 'Continue shopping': 'متابعة التسوق', 'Order number ': 'رقم الطلب ',
    'Card number': 'رقم البطاقة', 'Name on card': 'الاسم على البطاقة', 'Expiry (MM/YY)': 'تاريخ الانتهاء (شهر/سنة)', 'CVV': 'رمز الأمان CVV',
    '🔒 Card details go directly to the payment gateway. Kitabi never stores or logs your card number.': '🔒 بيانات البطاقة تذهب مباشرة إلى بوابة الدفع. كتابي لا يحفظ رقم بطاقتك أبدًا.',
    // orders
    'My orders': 'طلباتي', 'Order': 'الطلب', 'Date': 'التاريخ', 'Items': 'العناصر', 'Status': 'الحالة', 'You have no orders yet.': 'ليس لديك طلبات بعد.', 'Start shopping': 'ابدأ التسوق',
    'Book': 'الكتاب', 'Type': 'النوع', 'Qty': 'الكمية', 'Price at order': 'السعر وقت الطلب', 'Tracking': 'تتبّع الطلب', 'waiting': 'في الانتظار', 'Cancel order': 'إلغاء الطلب',
    'Order cancelled.': 'تم إلغاء الطلب.', 'Orders can be cancelled only before they are shipped.': 'يمكن إلغاء الطلب فقط قبل شحنه.', '← My orders': '→ طلباتي', '← All orders': '→ كل الطلبات',
    'Pending': 'قيد الانتظار', 'Confirmed': 'مؤكد', 'Shipped': 'تم الشحن', 'Delivered': 'تم التسليم', 'Cancelled': 'ملغي', 'Card': 'بطاقة',
    'Paid by card': 'مدفوع بالبطاقة', 'Paid (cash on delivery)': 'مدفوع (عند الاستلام)', 'To be paid on delivery': 'يُدفع عند الاستلام', 'Failed': 'فشل',
    'Mark Confirmed': 'تأكيد', 'Mark Shipped': 'تم الشحن', 'Mark Delivered': 'تم التسليم', 'All': 'الكل', 'Customer': 'العميل',
    // rentals
    'My rentals': 'إيجاراتي', 'Period': 'المدة', 'Rented on': 'تاريخ الإيجار', 'Due date': 'تاريخ الإرجاع', 'Fee': 'الرسوم', 'Late fee': 'غرامة التأخير', 'Active': 'نشط', 'Overdue': 'متأخر', 'Returned': 'تم الإرجاع',
    'You have not rented any books yet.': 'لم تستأجر أي كتاب بعد.', 'Find a book to rent': 'ابحث عن كتاب للإيجار', 'Confirm rental': 'تأكيد الإيجار', 'Rent now': 'استأجر الآن', 'Deliver to': 'التوصيل إلى',
    'The rental fee is paid in cash when the book is delivered. Return it by the due date to avoid the late fee.': 'رسوم الإيجار تُدفع نقدًا عند التوصيل. أرجِع الكتاب قبل موعده لتجنب غرامة التأخير.',
    'Log in to rent books.': 'سجّل الدخول لاستئجار الكتب.', 'Add a delivery address first.': 'أضف عنوان توصيل أولًا.', 'Due': 'الموعد', 'Record return': 'تسجيل الإرجاع', 'Return recorded.': 'تم تسجيل الإرجاع.',
    'Sorry, no rental copy of this book is available now.': 'عذرًا، لا توجد نسخة متاحة للإيجار الآن.', 'You already have an active rental of this book.': 'لديك إيجار نشط لهذا الكتاب بالفعل.',
    // used books
    'Tell us about your book. After the admin approves it, it appears in the catalog next to new copies of the same title.': 'أخبرنا عن كتابك. بعد موافقة المسؤول يظهر في الكتالوج بجانب النسخ الجديدة من نفس العنوان.',
    'Book title': 'اسم الكتاب', 'Author': 'المؤلف', 'Choose…': 'اختر…', 'Asking price (EGP)': 'السعر المطلوب (ج.م)', 'Notes (optional)': 'ملاحظات (اختياري)', 'Any marks, missing pages…': 'أي علامات أو صفحات ناقصة…',
    'Photos (1 to 3)': 'الصور (من 1 إلى 3)', 'Submit for approval': 'إرسال للمراجعة', 'Listing submitted. The admin will review it.': 'تم إرسال الإعلان. سيقوم المسؤول بمراجعته.',
    'My used-book listings': 'إعلانات كتبي المستعملة', '+ Sell another book': '+ بيع كتاب آخر', 'Photo': 'الصورة', 'Price': 'السعر', 'Submitted': 'تاريخ الإرسال',
    'You have not listed any books.': 'لم تعرض أي كتاب للبيع.', 'Like New': 'كالجديد', 'Good': 'جيد', 'Acceptable': 'مقبول', 'Approved': 'مقبول', 'Rejected': 'مرفوض', 'Sold': 'تم البيع', 'Reserved': 'محجوز',
    'Used-book listings': 'إعلانات الكتب المستعملة', 'Waiting for review': 'في انتظار المراجعة', 'Approve': 'قبول', 'Reject': 'رفض', 'Reject listing': 'رفض الإعلان',
    'Reason for rejecting': 'سبب الرفض', 'Listing approved.': 'تم قبول الإعلان.', 'Listing rejected.': 'تم رفض الإعلان.', 'Log in to sell a used book.': 'سجّل الدخول لبيع كتاب مستعمل.',
    // account
    'Email': 'البريد الإلكتروني', 'Password': 'كلمة المرور', 'Forgot your password?': 'نسيت كلمة المرور؟', 'Create an account': 'إنشاء حساب', 'Demo accounts': 'حسابات تجريبية',
    'Full name': 'الاسم الكامل', 'Mobile (optional)': 'الموبايل (اختياري)', 'Mobile': 'الموبايل', '8+ characters with letters and numbers': '8 أحرف أو أكثر بها حروف وأرقام',
    'Confirm password': 'تأكيد كلمة المرور', 'Already have an account?': 'لديك حساب بالفعل؟', 'Your account is ready.': 'تم إنشاء حسابك.', 'Reset your password': 'إعادة تعيين كلمة المرور',
    'Enter your email and we will send you a reset code.': 'أدخل بريدك وسنرسل لك كود إعادة التعيين.', 'Send reset code': 'إرسال الكود', 'Simulated e-mail': 'بريد إلكتروني تجريبي',
    'Kitabi has no e-mail service in Phase 1 (C-6), so the message is shown here:': 'لا يوجد في كتابي خدمة بريد في المرحلة الأولى (C-6)، لذلك تظهر الرسالة هنا:',
    'Your password reset code is:': 'كود إعادة تعيين كلمة المرور:', 'It is valid for 30 minutes.': 'صالح لمدة 30 دقيقة.', 'Choose a new password': 'اختر كلمة مرور جديدة', 'Reset code': 'كود إعادة التعيين',
    'New password': 'كلمة المرور الجديدة', 'Change password': 'تغيير كلمة المرور', 'Password changed. You can log in now.': 'تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.', 'Password changed.': 'تم تغيير كلمة المرور.',
    'My account': 'حسابي', 'My profile': 'ملفي الشخصي', 'Save profile': 'حفظ الملف', 'Profile updated.': 'تم تحديث الملف.', 'Current password': 'كلمة المرور الحالية', 'Confirm': 'تأكيد',
    'Delivery addresses': 'عناوين التوصيل', 'No addresses yet.': 'لا توجد عناوين بعد.', 'Add an address': 'إضافة عنوان', 'Name': 'الاسم', 'City': 'المدينة', 'Street and building': 'الشارع والمبنى',
    'Phone': 'الهاتف', 'Home, Work…': 'المنزل، العمل…', 'Add address': 'إضافة العنوان', 'Save changes': 'حفظ التغييرات', 'Address saved.': 'تم حفظ العنوان.', 'Edit address': 'تعديل العنوان',
    'Delete address': 'حذف العنوان', 'Address deleted.': 'تم حذف العنوان.', 'You are logged out.': 'تم تسجيل الخروج.', '📦 My orders': '📦 طلباتي', '⏰ My rentals': '⏰ إيجاراتي',
    '📗 My used-book listings': '📗 إعلانات كتبي المستعملة', '🔔 Notifications': '🔔 الإشعارات', 'Customers': 'العملاء', 'Joined': 'تاريخ التسجيل', 'Admin': 'مسؤول', 'Home': 'المنزل',
    // notifications
    'Notifications': 'الإشعارات', 'Mark all as read': 'تحديد الكل كمقروء', 'No notifications yet.': 'لا توجد إشعارات بعد.',
    // admin
    'Dashboard': 'لوحة التحكم', 'Books & stock': 'الكتب والمخزون', 'Categories': 'التصنيفات', 'Authors': 'المؤلفون', 'Used books': 'الكتب المستعملة', 'Coupons': 'الكوبونات',
    'Reports': 'التقارير', 'Settings': 'الإعدادات', 'Audit log': 'سجل المراجعة', 'Orders to ship': 'طلبات للشحن', 'Orders on the way': 'طلبات في الطريق', 'Sales today': 'مبيعات اليوم',
    'Active rentals': 'إيجارات نشطة', 'Overdue rentals': 'إيجارات متأخرة', 'Low-stock books': 'كتب قليلة المخزون', 'Latest orders': 'أحدث الطلبات', 'All books have enough stock.': 'كل الكتب لديها مخزون كافٍ.',
    '+ Add book': '+ إضافة كتاب', 'Filter by title': 'تصفية بالعنوان', 'Sale price': 'سعر البيع', 'Rental (7 days)': 'الإيجار (7 أيام)', 'For sale': 'للبيع', 'For rent': 'للإيجار', 'Visible': 'ظاهر', 'Hidden': 'مخفي',
    'Book hidden.': 'تم إخفاء الكتاب.', 'Book is visible again.': 'الكتاب ظاهر مرة أخرى.', 'Add a book': 'إضافة كتاب', 'Manage authors': 'إدارة المؤلفين', 'Manage categories': 'إدارة التصنيفات',
    'Year': 'السنة', 'ISBN': 'رقم ISBN', 'Description': 'الوصف', 'Sale price (EGP)': 'سعر البيع (ج.م)', 'Rental price for 7 days (EGP)': 'سعر الإيجار لمدة 7 أيام (ج.م)',
    'Change the number of copies from the Stock page.': 'غيّر عدد النسخ من صفحة المخزون.', 'Copies for sale': 'نسخ للبيع', 'Copies for rent': 'نسخ للإيجار', 'Cover image': 'صورة الغلاف',
    'Optional. Or copy the image to assets/covers/ and keep its path.': 'اختياري. أو انسخ الصورة إلى assets/covers.', 'Save book': 'حفظ الكتاب', 'Add book': 'إضافة الكتاب', 'Book saved.': 'تم حفظ الكتاب.', 'Book added.': 'تمت إضافة الكتاب.',
    'New category': 'تصنيف جديد', 'New author': 'مؤلف جديد', 'Books': 'الكتب', 'Saved.': 'تم الحفظ.', 'Deleted.': 'تم الحذف.',
    'Prices': 'الأسعار', 'Rental price, 7 days (EGP)': 'سعر الإيجار، 7 أيام (ج.م)', 'Save prices': 'حفظ الأسعار', 'Prices updated.': 'تم تحديث الأسعار.', 'Copies in stock': 'النسخ في المخزون',
    'Save copies': 'حفظ النسخ', 'Stock updated.': 'تم تحديث المخزون.', 'Record a restock': 'تسجيل توريد جديد', 'Copies received': 'النسخ المستلمة', 'For': 'لـ', 'Sale': 'البيع', 'Rental': 'الإيجار',
    'Note': 'ملاحظة', 'Supplier, invoice…': 'المورد، الفاتورة…', 'Record restock': 'تسجيل التوريد', 'Restock recorded.': 'تم تسجيل التوريد.', 'Stock movement history': 'سجل حركة المخزون',
    'Movement': 'الحركة', 'View book': 'عرض الكتاب', 'sold': 'بيع', 'rented out': 'تأجير', 'rental returned': 'إرجاع إيجار', 'returned to stock': 'إرجاع للمخزون', 'initial stock': 'مخزون أولي',
    'adjusted (sale)': 'تعديل (بيع)', 'adjusted (rental)': 'تعديل (إيجار)', 'restock (sale)': 'توريد (بيع)', 'restock (rental)': 'توريد (إيجار)',
    'Create a coupon': 'إنشاء كوبون', 'Code': 'الكود', 'Discount type': 'نوع الخصم', 'Percent (%)': 'نسبة (%)', 'Fixed amount (EGP)': 'مبلغ ثابت (ج.م)', 'Value': 'القيمة', 'Valid from': 'صالح من',
    'Valid until': 'صالح حتى', 'Usage limit': 'حد الاستخدام', 'Minimum subtotal (EGP, optional)': 'أقل مجموع (ج.م، اختياري)', 'Create coupon': 'إنشاء الكوبون', 'Save coupon': 'حفظ الكوبون',
    'Coupon saved.': 'تم حفظ الكوبون.', 'Valid': 'الصلاحية', 'Expired': 'منتهي', 'Inactive': 'غير نشط', 'Deactivate': 'إيقاف', 'Activate': 'تفعيل', 'Coupon deactivated.': 'تم إيقاف الكوبون.', 'Coupon activated.': 'تم تفعيل الكوبون.',
    'Sales report — ': 'تقرير المبيعات — ', 'Rental report — ': 'تقرير الإيجارات — ', 'Stock report': 'تقرير المخزون', 'Revenue': 'الإيرادات', 'Books sold': 'الكتب المباعة', 'Discounts': 'الخصومات',
    'Best-selling books': 'الأكثر مبيعًا', 'Copies': 'النسخ', 'Rentals started': 'إيجارات بدأت', 'Rental revenue': 'إيرادات الإيجار', 'Late fees': 'غرامات التأخير', 'Active now': 'نشط الآن', 'Overdue now': 'متأخر الآن',
    'Overdue book': 'الكتاب المتأخر', 'Days late': 'أيام التأخير', 'Available': 'المتاح', 'Stock value': 'قيمة المخزون', 'Low': 'منخفض', 'Month': 'الشهر', 'Show': 'عرض', 'All time': 'كل الأوقات',
    'Business settings': 'إعدادات المتجر', 'These change the store rules without changing code (NFR-MO-05).': 'تغيّر قواعد المتجر بدون تعديل الكود (NFR-MO-05).',
    'Rental periods (days)': 'مدد الإيجار (أيام)', 'Comma separated, e.g. 7,14,30': 'مفصولة بفاصلة، مثل 7,14,30', 'Late fee per day (EGP)': 'غرامة التأخير لكل يوم (ج.م)', 'Delivery fee (EGP)': 'رسوم التوصيل (ج.م)',
    'Free delivery from (EGP)': 'توصيل مجاني من (ج.م)', 'Low-stock threshold': 'حد المخزون المنخفض', 'Checkout hold time (minutes)': 'مدة حجز النسخ عند الشراء (دقائق)', 'Testing and demo': 'الاختبار والعرض',
    'Mock payment gateway': 'بوابة الدفع التجريبية', 'Payments succeed': 'الدفع ينجح', 'Card is declined': 'البطاقة مرفوضة', 'Gateway times out (5 s)': 'البوابة لا ترد (5 ثوانٍ)', 'Gateway is down (card hidden)': 'البوابة متوقفة (إخفاء البطاقة)',
    'Move "today" forward by (days)': 'تقديم "اليوم" بعدد أيام', 'Shows overdue rentals and expired coupons (AS-21)': 'لعرض الإيجارات المتأخرة والكوبونات المنتهية (AS-21)', 'Save settings': 'حفظ الإعدادات',
    'Settings saved. They apply to new orders and rentals now.': 'تم حفظ الإعدادات وتُطبَّق على الطلبات والإيجارات الجديدة.', 'Every admin change and every denied attempt (NFR-SE-07, AS-10).': 'كل تغيير من المسؤول وكل محاولة مرفوضة (NFR-SE-07, AS-10).',
    'Time': 'الوقت', 'User': 'المستخدم', 'Action': 'الإجراء', 'Result': 'النتيجة', 'Allowed': 'مسموح', 'Denied': 'مرفوض', 'guest': 'زائر',
    // errors from the business logic
    'Wrong email or password.': 'البريد أو كلمة المرور غير صحيحة.', 'Account locked for 15 minutes after 5 failed attempts.': 'تم قفل الحساب 15 دقيقة بعد 5 محاولات فاشلة.',
    'Enter your full name.': 'أدخل اسمك الكامل.', 'Enter a valid email address.': 'أدخل بريدًا إلكترونيًا صحيحًا.', 'Phone must be an Egyptian mobile number like 01012345678.': 'رقم الموبايل يجب أن يكون مصريًا مثل 01012345678.',
    'Phone must be like 01012345678.': 'رقم الهاتف يجب أن يكون مثل 01012345678.', 'Password must be at least 8 characters with letters and numbers.': 'كلمة المرور 8 أحرف على الأقل وبها حروف وأرقام.',
    'Passwords do not match.': 'كلمتا المرور غير متطابقتين.', 'An account with this email already exists.': 'يوجد حساب بهذا البريد بالفعل.', 'No account uses this email.': 'لا يوجد حساب بهذا البريد.',
    'The reset code is not correct.': 'كود إعادة التعيين غير صحيح.', 'The reset code expired. Ask for a new one.': 'انتهت صلاحية الكود. اطلب كودًا جديدًا.', 'Current password is wrong.': 'كلمة المرور الحالية خاطئة.',
    'Give the address a name, e.g. Home.': 'اكتب اسمًا للعنوان، مثل المنزل.', 'Enter the city.': 'أدخل المدينة.', 'Enter the street and building.': 'أدخل الشارع والمبنى.',
    'You can only change your own addresses.': 'يمكنك تعديل عناوينك فقط.', 'Book not found.': 'الكتاب غير موجود.', 'This book is no longer available.': 'هذا الكتاب لم يعد متاحًا.',
    'Enter the title.': 'أدخل العنوان.', 'Choose the author.': 'اختر المؤلف.', 'Choose the category.': 'اختر التصنيف.', 'Write a short description (10 characters or more).': 'اكتب وصفًا قصيرًا (10 أحرف أو أكثر).',
    'ISBN must have 10 or 13 digits.': 'رقم ISBN يجب أن يكون 10 أو 13 رقمًا.', 'Sale price must be more than 0.': 'سعر البيع يجب أن يكون أكبر من 0.', 'Rental price must be more than 0.': 'سعر الإيجار يجب أن يكون أكبر من 0.',
    'Enter the category name.': 'أدخل اسم التصنيف.', 'This category already exists.': 'هذا التصنيف موجود بالفعل.', 'Enter the author name.': 'أدخل اسم المؤلف.', 'Copies must be 0 or more.': 'عدد النسخ يجب أن يكون 0 أو أكثر.',
    'Enter how many copies arrived.': 'أدخل عدد النسخ المستلمة.', 'This book has no stock record.': 'لا يوجد سجل مخزون لهذا الكتاب.', 'Sorry, this book is out of stock.': 'عذرًا، نفدت كمية هذا الكتاب.',
    'This used copy is already in your cart.': 'هذه النسخة المستعملة في سلتك بالفعل.', 'There is only one copy of a used book.': 'يوجد نسخة واحدة فقط من الكتاب المستعمل.',
    'Admins cannot place orders. Log in as a customer.': 'المسؤول لا يمكنه الطلب. سجّل الدخول كعميل.', 'Missing checkout key.': 'مفتاح الطلب غير موجود.',
    'Some books in your cart are out of stock. Remove them or lower the quantity.': 'بعض الكتب في سلتك نفدت. احذفها أو قلّل الكمية.', 'Choose a delivery address.': 'اختر عنوان التوصيل.',
    'Choose a payment method.': 'اختر طريقة الدفع.', 'Card payment is temporarily unavailable. Please choose Cash on Delivery.': 'الدفع بالبطاقة غير متاح مؤقتًا. اختر الدفع عند الاستلام.',
    'Card details are missing.': 'بيانات البطاقة ناقصة.', 'This checkout was already submitted.': 'تم إرسال هذا الطلب بالفعل.', 'Card payment is temporarily unavailable.': 'الدفع بالبطاقة غير متاح مؤقتًا.',
    'Enter a valid 16-digit card number (test card: 4242 4242 4242 4242).': 'أدخل رقم بطاقة صحيحًا من 16 رقمًا (بطاقة تجريبية: 4242 4242 4242 4242).', 'Enter the name on the card.': 'أدخل الاسم على البطاقة.',
    'Expiry must be MM/YY.': 'تاريخ الانتهاء بصيغة شهر/سنة.', 'This card has expired.': 'انتهت صلاحية البطاقة.', 'CVV must be 3 digits.': 'رمز CVV من 3 أرقام.',
    'The payment gateway did not answer within 5 seconds.': 'بوابة الدفع لم ترد خلال 5 ثوانٍ.', 'The card was declined by the bank.': 'رفض البنك البطاقة.', 'Invalid card token.': 'رمز البطاقة غير صالح.',
    'This coupon code does not exist.': 'كود الخصم غير موجود.', 'This coupon is no longer active.': 'هذا الكوبون لم يعد نشطًا.', 'This coupon reached its usage limit.': 'وصل الكوبون لحد الاستخدام.',
    'Code must be 3–15 letters or numbers, e.g. BOOKS10.': 'الكود من 3 إلى 15 حرفًا أو رقمًا، مثل BOOKS10.', 'This code already exists.': 'هذا الكود موجود بالفعل.', 'Choose the discount type.': 'اختر نوع الخصم.',
    'Percent must be between 1 and 90.': 'النسبة بين 1 و 90.', 'Value must be more than 0.': 'القيمة يجب أن تكون أكبر من 0.', 'Choose the start date.': 'اختر تاريخ البداية.',
    'The end date must be after the start date.': 'تاريخ النهاية يجب أن يكون بعد البداية.', 'Usage limit must be 1 or more.': 'حد الاستخدام 1 أو أكثر.',
    'Order not found.': 'الطلب غير موجود.', 'This order belongs to another customer.': 'هذا الطلب يخص عميلًا آخر.', 'Rental not found.': 'الإيجار غير موجود.', 'This rental is already closed.': 'هذا الإيجار مغلق بالفعل.',
    'Choose a delivery address (add one in My account first).': 'اختر عنوان التوصيل (أضف عنوانًا من حسابي أولًا).', 'Only customers can rent books.': 'العملاء فقط يمكنهم الاستئجار.',
    'Only customers can sell used books.': 'العملاء فقط يمكنهم بيع الكتب المستعملة.', 'Enter the book title.': 'أدخل اسم الكتاب.', 'Choose the condition.': 'اختر الحالة.',
    'Asking price must be at least 10 EGP.': 'السعر المطلوب 10 ج.م على الأقل.', 'Add at least one photo of the book.': 'أضف صورة واحدة على الأقل للكتاب.', 'You can add up to 3 photos.': 'يمكنك إضافة 3 صور فقط.',
    'Listing not found.': 'الإعلان غير موجود.', 'Write the reason for rejecting (5 characters or more).': 'اكتب سبب الرفض (5 أحرف أو أكثر).', 'This used copy was already sold.': 'تم بيع هذه النسخة المستعملة بالفعل.',
    'You cannot buy your own used book.': 'لا يمكنك شراء كتابك المستعمل.', 'Only customers have a wishlist.': 'المفضلة للعملاء فقط.', 'This book is not in your wishlist.': 'هذا الكتاب ليس في مفضلتك.',
    'Enter at least one rental period, e.g. 7,14,30.': 'أدخل مدة إيجار واحدة على الأقل، مثل 7,14,30.', 'Choose an image file (JPG or PNG).': 'اختر صورة (JPG أو PNG).', 'This image could not be read.': 'تعذّرت قراءة الصورة.',
    'Browser storage is full. Use smaller photos or reset the demo data.': 'مساحة المتصفح ممتلئة. استخدم صورًا أصغر أو أعد البيانات التجريبية.', 'Someone else changed this data at the same moment. Please try again.': 'شخص آخر غيّر نفس البيانات في نفس اللحظة. حاول مرة أخرى.', 'The Kitabi server is not reachable. Check that it is running.': 'لا يمكن الوصول إلى خادم كتابي. تأكد أنه يعمل.', 'Only Admin users can do this.': 'هذا الإجراء للمسؤول فقط.',
    // categories of the seed catalog (English ones)
    'Fiction': 'روايات', 'Self-Help': 'تطوير الذات', 'Fantasy': 'فانتازيا', 'Dystopian Fiction': 'ديستوبيا', 'Classic': 'كلاسيكيات', 'Historical Fiction': 'رواية تاريخية',
    'Thriller': 'إثارة', 'Finance': 'مال وأعمال', 'Young Adult': 'لليافعين', 'Science': 'علوم', 'Science Fiction': 'خيال علمي', 'History': 'تاريخ',
  };

  /* ---------------- phrases with numbers or names ---------------- */
  const P = [
    [/^The server could not save the change \((.*)\)\.$/, (m) => 'الخادم لم يحفظ التغيير (' + m[1] + ').'],
    [/^([\d,.]+) EGP$/, (m) => m[1] + ' ج.م'],
    [/^Rent from ([\d,.]+) EGP$/, (m) => 'إيجار من ' + m[1] + ' ج.م'],
    [/^(\d+) used from ([\d,.]+) EGP$/, (m) => m[1] + ' مستعمل من ' + m[2] + ' ج.م'],
    [/^(\d+) book\(s\) · (\d+) ms$/, (m) => m[1] + ' كتاب · ' + m[2] + ' مللي ثانية'],
    [/^(\d+) days$/, (m) => m[1] + ' يوم'],
    [/^(\d+) day\(s\) left$/, (m) => 'متبقٍ ' + m[1] + ' يوم'],
    [/^(\d+) day\(s\) late$/, (m) => 'متأخر ' + m[1] + ' يوم'],
    [/^(\d+) rental cop(?:y|ies) available · late fee (\d+) EGP per day$/, (m) => m[1] + ' نسخة متاحة للإيجار · غرامة التأخير ' + m[2] + ' ج.م لكل يوم'],
    [/^✓ In stock \((\d+) available\)$/, (m) => '✓ متوفر (' + m[1] + ' متاح)'],
    [/^Only (\d+) cop(?:y is|ies are) available\.$/, (m) => 'المتاح ' + m[1] + ' نسخة فقط.'],
    [/^Only (\d+) left — lower the quantity\.$/, (m) => 'متبقٍ ' + m[1] + ' فقط — قلّل الكمية.'],
    [/^(.+) \((\d+)\)$/, (m, t) => { const x = t(m[1]); return x === m[1] ? null : x + ' (' + m[2] + ')'; }],
    [/^Place order · (.+)$/, (m, t) => 'تأكيد الطلب · ' + t(m[1])],
    [/^Free delivery for orders of (.+) or more\.$/, (m, t) => 'توصيل مجاني للطلبات من ' + t(m[1]) + ' أو أكثر.'],
    [/^Welcome, (.+?)!( Your cart was saved to your account\.)?$/, (m) => 'أهلًا ' + m[1] + '!' + (m[2] ? ' تم حفظ سلتك في حسابك.' : '')],
    [/^Rented until (.+)\.$/, (m) => 'تم الإيجار حتى ' + m[1] + '.'],
    [/^Order (KT-\d+)$/, (m) => 'الطلب ' + m[1]],
    [/^Order (KT-\d+) is now (\w+)\.$/, (m, t) => 'الطلب ' + m[1] + ' الآن ' + t(m[2]) + '.'],
    [/^Order (KT-\d+) is now (\w+) \((.+)\)\.$/, (m, t) => 'الطلب ' + m[1] + ' الآن ' + t(m[2]) + ' (' + t(m[3]) + ').'],
    [/^Order (KT-\d+) is confirmed\. Total ([\d.]+) EGP\.$/, (m) => 'تم تأكيد الطلب ' + m[1] + '. الإجمالي ' + m[2] + ' ج.م.'],
    [/^Update order (KT-\d+)$/, (m) => 'تحديث الطلب ' + m[1]],
    [/^Change status from (\w+) to (\w+)\?$/, (m, t) => 'تغيير الحالة من ' + t(m[1]) + ' إلى ' + t(m[2]) + '؟'],
    [/^Cancel order (KT-\d+)\? This cannot be undone\.$/, (m) => 'إلغاء الطلب ' + m[1] + '؟ لا يمكن التراجع.'],
    [/^Payment: (.+) — (.+?)( \(ref\. .+\))?$/, (m, t) => 'الدفع: ' + t(m[1]) + ' — ' + t(m[2]) + (m[3] || '')],
    [/^(Cash on Delivery|Card) — (.+)$/, (m, t) => t(m[1]) + ' — ' + t(m[2])],
    [/^Total: $/, () => 'الإجمالي: '],
    [/^Delivery to (.+)$/, (m) => 'التوصيل إلى ' + m[1]],
    [/^Reason: (.+)$/, (m, t) => 'السبب: ' + t(m[1])],
    [/^cancelled by customer$/, () => 'ألغاه العميل'], [/^cancelled by the store$/, () => 'ألغاه المتجر'], [/^payment failed$/, () => 'فشل الدفع'],
    [/^Email: (.+) · Role: (\w+)$/, (m, t) => 'البريد: ' + m[1] + ' · الدور: ' + t(m[2])],
    [/^Available now: (\d+) for sale, (\d+) for rent \(copies held during checkout are not counted\)\.$/, (m) => 'المتاح الآن: ' + m[1] + ' للبيع، ' + m[2] + ' للإيجار (لا تُحسب النسخ المحجوزة أثناء الشراء).'],
    [/^Stock: (.+)$/, (m) => 'المخزون: ' + m[1]],
    [/^⚠ Low stock \((\d+) copies or fewer\)$/, (m) => '⚠ مخزون منخفض (' + m[1] + ' نسخ أو أقل)'],
    [/^(\d+) left$/, (m) => 'متبقٍ ' + m[1]],
    [/^Sales report — (.+)$/, (m, t) => 'تقرير المبيعات — ' + t(m[1])], [/^Rental report — (.+)$/, (m, t) => 'تقرير الإيجارات — ' + t(m[1])],
    [/^all time$/, () => 'كل الأوقات'],
    [/^Record that "(.+)" was returned( with a late fee of (.+))?\?$/, (m, t) => 'تسجيل إرجاع "' + m[1] + '"' + (m[2] ? ' مع غرامة ' + t(m[3]) : '') + '؟'],
    [/^(.+) for (\d+) days: $/, (m) => m[1] + ' لمدة ' + m[2] + ' يوم: '],
    [/^ for (\d+) days: $/, (m) => ' لمدة ' + m[1] + ' يوم: '],
    [/^Used · (.+)$/, (m, t) => 'مستعمل · ' + t(m[1])],
    [/^Used \((.+)\)$/, (m, t) => 'مستعمل (' + t(m[1]) + ')'],
    [/^Coupon (\w+) applied\.$/, (m) => 'تم تطبيق الكوبون ' + m[1] + '.'],
    [/^Discount \((\w+)\)$/, (m) => 'الخصم (' + m[1] + ')'],
    [/^(\d+) \/ (\d+)$/, () => null],
    [/^Edit coupon (\w+)$/, (m) => 'تعديل الكوبون ' + m[1]],
    [/^Delete "(.+)"\?$/, (m) => 'حذف "' + m[1] + '"؟'],
    [/^· seller: (.+) · (.+)$/, (m) => '· البائع: ' + m[1] + ' · ' + m[2]],
    [/^This coupon expired on (.+)\.$/, (m) => 'انتهت صلاحية الكوبون في ' + m[1] + '.'],
    [/^This coupon starts on (.+)\.$/, (m) => 'يبدأ الكوبون في ' + m[1] + '.'],
    [/^This coupon needs a subtotal of at least (.+) EGP\.$/, (m) => 'يحتاج الكوبون مجموعًا لا يقل عن ' + m[1] + ' ج.م.'],
    [/^Account locked after 5 failed attempts\. Try again in (\d+) minute\(s\)\.$/, (m) => 'الحساب مقفول بعد 5 محاولات فاشلة. حاول بعد ' + m[1] + ' دقيقة.'],
    [/^"(.+)" is out of stock( for rent)?\.$/, (m) => 'نفدت كمية "' + m[1] + '"' + (m[2] ? ' للإيجار' : '') + '.'],
    [/^Only Admin users can (.+)\.$/, () => 'هذا الإجراء للمسؤول فقط.'],
    [/^An order cannot go from (\w+) to (\w+)\.$/, (m, t) => 'لا يمكن نقل الطلب من ' + t(m[1]) + ' إلى ' + t(m[2]) + '.'],
    [/^This order was already (\w+), so it cannot be cancelled\.$/, (m, t) => 'الطلب ' + t(m[1].charAt(0).toUpperCase() + m[1].slice(1)) + ' بالفعل، لذا لا يمكن إلغاؤه.'],
    [/^This listing was already (\w+)\.$/, (m) => 'تمت مراجعة هذا الإعلان بالفعل.'],
    [/^This category has (\d+) book\(s\)\. Move them to another category first\.$/, (m) => 'هذا التصنيف به ' + m[1] + ' كتاب. انقلها لتصنيف آخر أولًا.'],
    [/^This author has (\d+) book\(s\) in the catalog, so they cannot be deleted\.$/, (m) => 'هذا المؤلف له ' + m[1] + ' كتاب في الكتالوج، لذا لا يمكن حذفه.'],
    [/^Choose a rental period: (.+) days\.$/, (m) => 'اختر مدة الإيجار: ' + m[1] + ' يوم.'],
    [/^A used copy must cost less than a new one \((.+)\)\.$/, (m) => 'سعر المستعمل يجب أن يكون أقل من الجديد (' + m[1] + ').'],
    // notifications
    [/^You rented "(.+)" until (.+)\.$/, (m) => 'استأجرت "' + m[1] + '" حتى ' + m[2] + '.'],
    [/^"(.+)" is overdue\. A late fee of (\d+) EGP per day applies\.$/, (m) => '"' + m[1] + '" متأخر. تُطبق غرامة ' + m[2] + ' ج.م عن كل يوم.'],
    [/^Reminder: return "(.+)" by (.+)\.$/, (m) => 'تذكير: أرجِع "' + m[1] + '" قبل ' + m[2] + '.'],
    [/^We received "(.+)"\. Thank you!( Late fee: (.+) EGP\.)?$/, (m) => 'استلمنا "' + m[1] + '". شكرًا لك!' + (m[2] ? ' غرامة التأخير: ' + m[3] + ' ج.م.' : '')],
    [/^Low stock: "(.+)" has (\d+) copies for sale left\.$/, (m) => 'مخزون منخفض: تبقّى ' + m[2] + ' نسخ للبيع من "' + m[1] + '".'],
    [/^Price drop: "(.+)" is now (.+) EGP \(was (.+) EGP\)\.$/, (m) => 'انخفض السعر: "' + m[1] + '" الآن ' + m[2] + ' ج.م (كان ' + m[3] + ' ج.م).'],
    [/^Back in stock: "(.+)" can be ordered again\.$/, (m) => 'عاد للمخزون: يمكنك طلب "' + m[1] + '" مرة أخرى.'],
    [/^New used-book listing to review: "(.+)"\.$/, (m) => 'إعلان كتاب مستعمل جديد للمراجعة: "' + m[1] + '".'],
    [/^Your listing "(.+)" was approved\. It is now shown in the catalog\.$/, (m) => 'تم قبول إعلانك "' + m[1] + '" وهو يظهر الآن في الكتالوج.'],
    [/^Your listing "(.+)" was rejected: (.+)$/, (m) => 'تم رفض إعلانك "' + m[1] + '": ' + m[2]],
    [/^Your used copy of "(.+)" was sold \(order (.+)\)\.$/, (m) => 'تم بيع نسختك المستعملة من "' + m[1] + '" (طلب ' + m[2] + ').'],
    [/^([\d.]+) rating$/, (m) => 'التقييم ' + m[1]],
    [/^([\d,.]+) EGP \(min ([\d,.]+) EGP\)$/, (m) => m[1] + ' ج.م (بحد أدنى ' + m[2] + ' ج.م)'],
    [/^Home( — |: )(.+)$/, (m) => 'المنزل' + m[1] + m[2]],
    [/^Admin: (.+)$/, (m) => 'مسؤول: ' + m[1]],
    [/^Customer: (.+)$/, (m) => 'عميل: ' + m[1]],
  ];

  function t(s) {
    if (lang !== 'ar' || s == null) return s;
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
    const core = s.trim();
    if (!core) return s;
    if (Object.prototype.hasOwnProperty.call(AR, core)) return lead + AR[core] + trail;
    for (const [re, fn] of P) {
      const m = core.match(re);
      if (m) { const out = fn(m, t); if (out != null) return lead + out + trail; }
    }
    return s;
  }

  const originals = new WeakMap();
  function skip(el) { return !el || el.closest('[dir=auto]:not(.i18n), script, style, code, .no-i18n'); }
  function translateNode(root) {
    if (lang !== 'ar' || !root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; const list = [];
    while ((n = w.nextNode())) list.push(n);
    if (root.nodeType === 3) list.push(root);
    list.forEach(doText);
    const els = [root].concat(Array.prototype.slice.call(root.querySelectorAll('[placeholder],[aria-label],[title]')));
    els.forEach(e => ['placeholder', 'aria-label', 'title'].forEach(a => {
      if (!e.hasAttribute || !e.hasAttribute(a) || (a !== 'placeholder' && skip(e))) return;
      const v = e.getAttribute(a), x = t(v);
      if (x !== v) e.setAttribute(a, x);
    }));
  }
  function doText(n) {
    if (skip(n.parentElement)) return;
    const v = n.nodeValue;
    if (!/[A-Za-z]/.test(v)) return;
    const x = t(v);
    if (x !== v) { originals.set(n, v); n.nodeValue = x; }
  }

  let observer = null;
  function start() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = lang === 'ar' ? 'كتابي — متجر الكتب' : 'Kitabi — Online Bookstore';
    if (observer) observer.disconnect();
    if (lang !== 'ar') return;
    translateNode(document.body);
    observer = new MutationObserver(muts => muts.forEach(m => {
      if (m.type === 'childList') m.addedNodes.forEach(translateNode);
      else if (m.type === 'characterData') doText(m.target);
    }));
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function set(l) {
    lang = l === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    location.reload();
  }
  return { t, start, set, get lang() { return lang; }, translateNode };
})();

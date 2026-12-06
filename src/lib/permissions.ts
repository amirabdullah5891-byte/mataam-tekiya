// نظام الصلاحيات التفصيلي لكل مستخدم
// كل تبويب/قسم له صلاحية مستقلة يمكن منحها أو حجبها لأي مستخدم

export type PermissionKey =
  | 'dashboard'        // لوحة المعلومات
  | 'invoices'         // الفواتير
  | 'purchases'        // المشتريات
  | 'inventory'        // المخزون
  | 'expenses'         // المصروفات
  | 'suppliers'        // الموردون
  | 'reports'          // التقارير
  | 'users'            // المستخدمون (admin only)
  | 'customerOrders'   // طلبات الزبائن
  | 'customers'        // المحافظ الرقمية
  | 'reviews'          // تقييمات الأطباق
  | 'audit'            // سجل الأحداث
  | 'menu'             // قائمة الطعام (إدارة)
  | 'shifts'           // الورديات
  | 'coupons'          // الكوبونات
  | 'loyalty'          // نقاط الولاء
  | 'recipes'          // بطاقات الأطباق والوصفات
  | 'employees'        // الموظفون
  | 'vouchers'         // السندات المالية
  | 'purchaseOrders'   // أوامر الشراء
  | 'inventoryOrders'  // أوامر المخزون
  | 'assets'           // الأصول الثابتة
  | 'accounts'         // الحسابات المالية
  | 'journal'          // القيود المحاسبية
  | 'settings'         // الإعدادات (admin only)
  | 'sms'              // سجل SMS
  | 'walletManagement' // إدارة المحفظة (محاسب/مدير)

// كل الصلاحيات المتاحة
export const ALL_PERMISSIONS: { key: PermissionKey; label: string; description: string }[] = [
  { key: 'dashboard', label: 'لوحة المعلومات', description: 'عرض الإحصائيات والمبيعات' },
  { key: 'customerOrders', label: 'طلبات الزبائن', description: 'استقبال ومعالجة طلبات الزبائن' },
  { key: 'invoices', label: 'الفواتير', description: 'إنشاء وطباعة الفواتير' },
  { key: 'purchases', label: 'المشتريات', description: 'إنشاء فواتير الشراء من الموردين' },
  { key: 'customers', label: 'المحافظ الرقمية', description: 'إدارة محافظ الزبائن وشحن الأرصدة' },
  { key: 'inventory', label: 'المخزون', description: 'إدارة أصناف المخزون والكميات' },
  { key: 'suppliers', label: 'الموردون', description: 'إدارة بيانات الموردين' },
  { key: 'expenses', label: 'المصروفات', description: 'تسجيل المصروفات (رواتب، إيجار، إلخ)' },
  { key: 'reviews', label: 'تقييمات الأطباق', description: 'مراجعة وإدارة تقييمات الزبائن' },
  { key: 'reports', label: 'التقارير', description: 'عرض تقارير المبيعات والمخزون' },
  { key: 'audit', label: 'سجل الأحداث', description: 'عرض سجل العمليات الأمنية' },
  { key: 'menu', label: 'قائمة الطعام', description: 'إضافة وتعديل وحذف الأطباق' },
  { key: 'users', label: 'المستخدمون', description: 'إدارة حسابات المستخدمين (المدير فقط)' },
  { key: 'shifts', label: 'الورديات', description: 'إدارة ورديات الكاشير (فتح/إقفال)' },
  { key: 'coupons', label: 'الكوبونات', description: 'إدارة كوبونات الخصم' },
  { key: 'loyalty', label: 'نقاط الولاء', description: 'إدارة نقاط الولاء للزبائن' },
  { key: 'recipes', label: 'بطاقات الأطباق', description: 'إدارة وصفات الأطباق والمقادير وتكاليفها' },
  { key: 'employees', label: 'الموظفون', description: 'إدارة بطاقات الموظفين والرواتب والمدفوعات' },
  { key: 'vouchers', label: 'السندات المالية', description: 'إدارة سندات القبض والصرف' },
  { key: 'purchaseOrders', label: 'أوامر الشراء', description: 'إنشاء ومتابعة أوامر الشراء من الموردين' },
  { key: 'inventoryOrders', label: 'أوامر المخزون', description: 'إدارة أوامر الاستلام والتسليم والإذنات' },
  { key: 'assets', label: 'الأصول الثابتة', description: 'إدارة الأصول الثابتة والإهلاك السنوي' },
  { key: 'accounts', label: 'الحسابات المالية', description: 'إدارة دليل الحسابات والشجرة المحاسبية' },
  { key: 'journal', label: 'القيود المحاسبية', description: 'إنشاء وإدارة القيود المحاسبية المزدوجة' },
  { key: 'walletManagement', label: 'إدارة المحفظة', description: 'مراجعة طلبات شحن المحفظة وإدارة المحافظ' },
  { key: 'settings', label: 'الإعدادات', description: 'إدارة إعدادات النظام (المدير فقط)' },
  { key: 'sms', label: 'سجل SMS', description: 'إرسال وعرض سجل رسائل SMS' },
]

// الصلاحيات الافتراضية حسب الدور
export function getDefaultPermissions(role: string): Record<PermissionKey, boolean> {
  switch (role) {
    case 'admin':
      // المدير له كل الصلاحيات
      return ALL_PERMISSIONS.reduce((acc, p) => ({ ...acc, [p.key]: true }), {} as Record<PermissionKey, boolean>)
    case 'manager':
      // المشرف: كل شيء إلا إدارة المستخدمين
      return {
        dashboard: true,
        customerOrders: true,
        invoices: true,
        purchases: true,
        customers: true,
        inventory: true,
        suppliers: true,
        expenses: true,
        reviews: true,
        reports: true,
        audit: true,
        menu: true,
        users: false,
        shifts: true,
        coupons: true,
        loyalty: true,
        recipes: true,
        employees: true,
        vouchers: true,
        purchaseOrders: true,
        inventoryOrders: true,
        assets: true,
        accounts: true,
        journal: true,
        settings: false,
        sms: true,
        walletManagement: true,
      }
    case 'cashier':
      // الكاشير: العمليات اليومية الأساسية فقط
      return {
        dashboard: true,
        customerOrders: true,
        invoices: true,
        purchases: false,
        customers: true,
        inventory: false,
        suppliers: false,
        expenses: false,
        reviews: false,
        reports: false,
        audit: false,
        menu: false,
        users: false,
        shifts: true,
        coupons: true,
        loyalty: true,
        recipes: false,
        employees: false,
        vouchers: false,
        purchaseOrders: false,
        inventoryOrders: false,
        assets: false,
        accounts: false,
        journal: false,
        settings: false,
        sms: false,
        walletManagement: false,
      }
    case 'kitchen':
      // غرفة المناولة: لا صلاحيات إدارية - يرى فقط شاشة الطلبات
      return ALL_PERMISSIONS.reduce(
        (acc, p) => ({ ...acc, [p.key]: false }),
        {} as Record<PermissionKey, boolean>
      )
    default:
      return ALL_PERMISSIONS.reduce((acc, p) => ({ ...acc, [p.key]: false }), {} as Record<PermissionKey, boolean>)
  }
}

// تحويل الصلاحيات من JSON string إلى كائن
export function parsePermissions(permissionsStr: string | null | undefined, role: string): Record<PermissionKey, boolean> {
  if (!permissionsStr) {
    return getDefaultPermissions(role)
  }
  try {
    const parsed = JSON.parse(permissionsStr)
    // دمج مع الافتراضي لضمان وجود كل المفاتيح
    const defaults = getDefaultPermissions(role)
    return { ...defaults, ...parsed }
  } catch {
    return getDefaultPermissions(role)
  }
}

// تحويل الصلاحيات من كائن إلى JSON string
export function serializePermissions(permissions: Record<PermissionKey, boolean>): string {
  return JSON.stringify(permissions)
}

// فحص صلاحية واحدة
export function hasPermission(
  permissions: Record<PermissionKey, boolean>,
  key: PermissionKey
): boolean {
  return permissions[key] === true
}

// المسميات الوظيفية المقترحة
export const JOB_TITLES = [
  'مدير عام',
  'مدير المطعم',
  'محاسب',
  'مشرف',
  'كاشير',
  'ويتر',
  'شيف',
  'مساعد شيف',
  'عامل مطبخ',
  'موظف استقبال',
  'موظف توصيل',
  'أخرى',
]

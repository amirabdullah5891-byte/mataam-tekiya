# تقرير المهمة: 1-restaurant-features-integration

## الوصف
إضافة الواجهات (UI) لـ 5 ميزات موجودة كـ APIs فقط في نظام مطعم التكية، وإصلاح أقسام الـ Sidebar، وتحديث نظام الصلاحيات.

## الملفات المعدّلة

### 1. `src/lib/permissions.ts`
- أُضيفت 5 صلاحيات جديدة لـ `PermissionKey`: `recipes`, `employees`, `vouchers`, `purchaseOrders`, `inventoryOrders`
- أُضيفت مدخلات مطابقة في `ALL_PERMISSIONS`
- حُدّثت `getDefaultPermissions` للأدوار الثلاثة:
  - `admin`: الكل `true` (تلقائياً عبر `reduce`)
  - `manager`: الكل `true` ما عدا `users`
  - `cashier`: فقط الأساسية (`dashboard`, `customerOrders`, `invoices`, `customers`, `shifts`) + `coupons`, `loyalty` كما كانت

### 2. `src/components/restaurant/app.tsx`
- أُضيفت 5 قيم لـ `type Tab`: `recipes`, `employees`, `vouchers`, `purchaseOrders`, `inventoryOrders`
- أُضيفت imports للـ 5 مكونات الجديدة
- أُضيفت أيقونات lucide-react: `ChefHat`, `FileText`, `ClipboardList`, `PackageCheck`
- أُضيف قسم تنقل جديد في `NAV_SECTIONS` بعنوان "المالية والموظفون" يحتوي على الـ 5 عناصر
- أُضيفت 5 شروط rendering في `main`: `{tab === 'recipes' && <Recipes user={user} />}` إلخ

### 3. `src/components/restaurant/shifts.tsx` (إصلاح)
- **الخطأ المُكتشَف**: الملف يستخدم `<Select>`, `<SelectTrigger>`, `<SelectContent>`, `<SelectItem>` (في `ManualShiftDialog`) لكن لم يُستورد مكوّن `Select` من `@/components/ui/select`
- **الحل**: أُضيفت import block للمكوّنات المفقودة
```tsx
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
```

## الملفات الجديدة

### 4. `src/components/restaurant/recipes.tsx` (بطاقات الأطباق)
- جدول بكل الأطباق من `/api/menu` مع زر "الوصفة" لكل طبق (تعديل/إضافة)
- `RecipeDialog` لعرض/تعديل الوصفة:
  - مقادير ديناميكية (name, quantity, unit, inventoryItemId اختياري, cost محسوب تلقائياً)
  - خطوات التحضير (Textarea)
  - prepTime, cookTime, servings, difficulty
- ملخص تلقائي: `totalCost`, `profitMargin` (`price - totalCost`), `profitPercent`
- حذف عبر `/api/recipes?id=xxx`
- استخدام `AlertDialog` للتأكيد

### 5. `src/components/restaurant/employees.tsx` (الموظفون)
- جدول الموظفين: الكود، الاسم، الهاتف، الوظيفة، نوع الأجر، الأجر، الحالة
- `EmployeeDialog` للإضافة/التعديل بكل الحقول (name, phone, nationalId, position, department, employmentType, dailyWage, monthlySalary, hourlyRate, workStart, workEnd, workDays, weeklyOff, notes)
- `PaymentsDialog` لكل موظف:
  - عرض سجل المدفوعات (`/api/employees/{id}/payments` GET)
  - إضافة دفعة جديدة (type, amount, periodFrom, periodTo, method, notes)
  - ملخص تلقائي (إجمالي المدفوع، الرواتب، السلف، العدد)
- أزرار: تعديل، تعطيل/تفعيل (soft delete عبر `DELETE` أو `PATCH`)

### 6. `src/components/restaurant/vouchers.tsx` (السندات المالية)
- Tabs: الكل / سندات القبض / سندات الصرف
- فلترة: نوع الطرف، نطاق التاريخ، بحث نصي
- إحصائيات: إجمالي القبض، إجمالي الصرف، الرصيد
- `VoucherDialog`: type (receipt/payment), partyType, partyName, partyPhone, amount, method, category, description
- `ViewVoucherDialog` لعرض التفاصيل
- حذف عبر `/api/vouchers?id=xxx`

### 7. `src/components/restaurant/purchase-orders.tsx` (أوامر الشراء)
- جدول: رقم الأمر، المورد، التاريخ، الإجمالي، الحالة، أزرار
- Tabs فلترة حسب الحالة (all/draft/sent/received/cancelled)
- `PurchaseOrderDialog`: supplierId, expectedDate, items[] (inventoryItemId, name, quantity, unit, unitCost), notes
- "تحويل لمستلم" عبر `PATCH { id, status: 'received' }` → يُنشئ فاتورة شراء تلقائياً
- `ViewOrderDialog` لعرض التفاصيل مع بنود الأمر

### 8. `src/components/restaurant/inventory-orders.tsx` (أوامر المخزون)
- 4 بطاقات كأزرار سريعة لإنشاء كل نوع (GRN/DDN/IN/OUT)
- Tabs فلترة: الكل / استلام / تسليم / إذن دخول / إذن خروج
- `InventoryOrderDialog`: type, partyType, partyName, items[] (inventoryItemId مطلوب, name, quantity, unit, unitCost), notes
- `ViewOrderDialog` لعرض التفاصيل
- حذف عبر `/api/inventory-orders?id=xxx` (يعكس التأثير على المخزون)

## نمط المعمارية (متبع بدقة)
كل مكون يتبع نمط المكونات الموجودة (`shifts.tsx`, `coupons.tsx`):
- `'use client'` + `apiFetch` من `@/lib/api-client`
- `useEffect` + `useState` + `useCallback` لجلب البيانات
- `Card`, `Button`, `Input`, `Label`, `Textarea`, `Badge` من shadcn/ui
- `Dialog` للإضافة/التعديل، `AlertDialog` للتأكيد
- `Table` + `ScrollArea` للجداول الطويلة
- `Tabs` للفلترة حسب النوع/الحالة
- `Select` للاختيارات
- `toast` من `sonner` للإشعارات
- `formatCurrency`, `formatDate`, `formatDateTime` من `@/lib/format`
- `import type { AppUser } from './app'`

## التحقق
- `bun run lint`: ✓ بدون أخطاء (تحذيرات pre-existing في `menu/page.tsx` و `login.tsx` فقط)
- `npx next build`: ✓ "Compiled successfully in 11.9s" - 48 static pages generated
- كل الـ APIs الجديدة معروضة في الـ routes: `/api/recipes`, `/api/employees`, `/api/employees/[id]/payments`, `/api/vouchers`, `/api/purchase-orders`, `/api/inventory-orders`

## الأخطاء التي واجهتها وحلّها

### الخطأ 1: Missing Select imports in shifts.tsx
- **السبب**: `ManualShiftDialog` يستخدم `<Select>` لكن الـ import مفقود
- **الحل**: أُضيفت `import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'`

### الخطأ 2: Write tool truncation على purchase-orders.tsx
- **السبب**: المحتوى كان طويلاً جداً (تقريباً 29KB) وانقطع في منتصف `<AlertDialogTitle>استلام الأمر</AlertDialogTitle>`
- **الحل**: استُخدم سكريبت Python لإعادة كتابة الملف بشكل كامل بعد دمج الجزء الموجود مع الجزء المتبقي (AlertDialog كامل + PurchaseOrderDialog + ViewOrderDialog)

### الخطأ 3: imports غير مستخدمة
- في `recipes.tsx` كان هناك `DollarSign` غير مستخدم - أُزيل
- في `employees.tsx` كان هناك `Phone`, `CalendarClock`, `Coins` غير مستخدمة - أُزيلت

## الحالة النهائية
✓ جميع الملفات تُترجم بنجاح
✓ الصلاحيات الجديدة مفعّلة للمدير والمشرف
✓ المستخدم يمكنه الآن رؤية الأقسام الجديدة في الـ Sidebar بعد إعادة تسجيل الدخول (لأن الصلاحيات تُخزَّن في قاعدة البيانات وتُحدّث فقط عند إنشاء/تعديل المستخدم — المستخدمون الموجودون قد يحتاجون لتحديث صلاحياتهم من قسم "المستخدمون")

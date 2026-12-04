# Task 1-7: مطعم التكية - 7 ميزات متقدمة

**Agent**: Code (single agent)
**Date**: 2026-12-04
**Status**: مكتملة بنجاح

## الملخص التنفيذي

تم تطوير 7 ميزات متقدمة لنظام مطعم التكية على Next.js 16 + TypeScript + Prisma + PostgreSQL (Neon). البناء ناجح، الـ lint نظيف (تحذير واحد فقط في ملف لم يُعدّل)، جميع الـ endpoints تستجيب بالشكل الصحيح (200 للعامة، 401 للمصادقة).

## التحديثات على Prisma Schema

### 1. تحديث موديل `Review` (إضافة 6 حقول جديدة):
- `staffResponse` (String?) - رد المطبخ على التقييم
- `staffResponseById` (String?) - المستخدم الذي رد
- `staffRespondedAt` (DateTime?) - وقت الرد
- `sentimentScore` (Float?) - درجة المشاعر -1 إلى 1
- `sentimentLabel` (String?) - positive/neutral/negative
- `images` (String?) - JSON array لروابط الصور
- فهرس جديد على `sentimentLabel`

### 2. إضافة موديل `MarketingCampaign`:
- id, title, message, targetGroup (all/gold/silver/regular/specific)
- targetPhones (JSON) - للأرقام المحددة
- status (draft/sending/sent/failed), totalSent, totalFailed, totalRecipients
- scheduledAt, sentAt, createdById, createdAt, updatedAt
- فهارس على status, targetGroup, createdAt

### 3. إضافة موديل `MarketingTemplate`:
- id, name, category (promotion/greeting/survey/reminder/other)
- message (يدعم متغيرات {name}, {phone}, {points}, {lastOrder}, {tier})
- variables (JSON), isActive, createdById
- فهارس على category, isActive

### 4. تحديث موديل `User`:
- إضافة علاقات `marketingCampaigns` و `marketingTemplates` العكسية

## الـ APIs المنشأة (6 ملفات)

| # | المسار | الطريقة | الوصف | الصلاحية |
|---|--------|---------|-------|----------|
| 1 | `/api/menu/cost-tracking` | GET | تتبع تكلفة كل طبق لحظياً + مقارنة مع سعر البيع + تنبيهات | الجميع |
| 2 | `/api/reports/ai-forecast` | GET | توقع الأسبوع القادم + ساعات الذروة + اقتراح شراء + جدول موظفين | مدير/مشرف |
| 3 | `/api/reports/financial-statements` | GET | ميزان المراجعة + قائمة الدخل + الميزانية العمومية | مدير فقط |
| 4 | `/api/reviews/with-responses` | GET, POST | جلب التقييمات + إضافة رد + تحليل مشاعر | مدير/مشرف |
| 5 | `/api/marketing/campaigns` | GET, POST, DELETE | الحملات التسويقية + الإرسال عبر `/api/sms/send` | مدير/مشرف |
| 6 | `/api/marketing/templates` | GET, POST, PATCH | قوالب الرسائل الجاهزة + 6 قوالب افتراضية | مدير/مشرف |

## المكونات (4 ملفات React)

| # | المكون | الوصف |
|---|--------|-------|
| 1 | `cost-tracking.tsx` | جدول تفصيلي بالتكلفة + تنبيهات + نافذة تفاصيل المكونات |
| 2 | `ai-forecast.tsx` | بطاقات التوقع + رسوم بيانية (recharts) + اقتراحات الشراء والموظفين |
| 3 | `financial-statements.tsx` | 3 تبويبات: ميزان المراجعة / قائمة الدخل / الميزانية العمومية + فلترة تواريخ |
| 4 | `marketing.tsx` | 2 تبويبات: الحملات + القوالب + نماذج إنشاء + معاينة |

## الصفحات الجديدة (2 ملفات)

| # | الصفحة | الوصف |
|---|--------|-------|
| 1 | `/kiosk` | كشك الطلب الذاتي - واجهة لمس كبيرة (h-14/h-16)، سلة جانبية، شاشة تأكيد، بدون كود كاشير |
| 2 | `/mobile-app` | تطبيق الزبون - PWA enhancement، تثبيت التطبيق، إشعارات push، محفظة، نقاط، سجل طلبات |

## الملفات المعدّلة (3 ملفات)

| # | الملف | التعديل |
|---|------|---------|
| 1 | `prisma/schema.prisma` | تحديث Review + إضافة MarketingCampaign, MarketingTemplate + علاقات User |
| 2 | `src/components/restaurant/app.tsx` | إضافة 4 تبويبات جديدة للـ Sidebar + 2 روابط واجهة الزبون (kiosk, mobile-app) |
| 3 | `public/manifest.json` | تحسين PWA: start_url=/mobile-app, display_override, screenshots, shortcuts محدّثة |
| 4 | `.env` | تحديث DATABASE_URL إلى PostgreSQL Neon |

## الـ Audit Actions الجديدة

تستخدم `logAudit` مع الأكشنز التالية (مقبولة كـ string):
- `campaign_create`, `campaign_send`, `campaign_delete`
- `marketing_template_create`, `marketing_template_update`
- `review_respond`, `review_analyze`

## التحقق من الجودة

- ✅ `npx next build` ناجح (74 صفحة، 0 أخطاء)
- ✅ `bun run lint` ناجح (0 أخطاء، تحذير واحد فقط في menu/page.tsx لم يُعدّل)
- ✅ `prisma db push` ناجح (Database in sync)
- ✅ الـ endpoints تستجيب بشكل صحيح:
  - الصفحات العامة: 200 OK
  - الـ APIs المصادقة: 401 ( unauthorized - متوقع بدون جلسة)
- ✅ الـ Dev server يعمل على المنفذ 3000

## الـ Methodology المستخدمة

### تتبع التكلفة:
- لكل طبق: اجلب Recipe + RecipeIngredient + InventoryItem.costPerUnit
- totalCost = Σ(quantity × costPerUnit) (من المخزون المرتبط) أو cost المسجل
- profitMargin = price - totalCost
- profitPercent = (profitMargin / price) × 100
- تنبيه: low_margin (<30%), losing (<0), no_recipe, cost_changed

### التنبؤ بالذكاء الاصطناعي:
- متوسط الطلبات اليومي لكل يوم أسبوعي خلال آخر 30 يوم
- عامل نمو 5% للتوقع
- اقتراح الشراء: dailyAvg × 7 × 1.2 (احتياطي 20%)
- اقتراح الموظفين: 15 طلب/موظف، فترة الوردية محسوبة من ساعة الذروة

### تحليل المشاعر:
- قاموس كلمات إيجابية (24 كلمة) وسلبية (32 كلمة) بدون مكتبات خارجية
- تطبيع النص (الهمزات، الياءات، التشكيل)
- score = (positive - negative) / total
- label: positive (>0.2), neutral (-0.2..0.2), negative (<-0.2)

### القوائم المالية:
- ميزان المراجعة: حساب رصيد افتتاحي + حركة الفترة + رصيد ختامي
- قائمة الدخل: الإيرادات - المصروفات = صافي الربح
- الميزانية العمومية: الأصول = الخصوم + حقوق الملكية + صافي الربح
- التحقق من المعادلة المحاسبية (balanced flag)

## ملاحظات للميزات المستقبلية

1. تحليل المشاعر يمكن تحسينه بمكتبة متخصصة (مثل `arabia` أو نموذج AI حقيقي)
2. التنبؤ يمكن تطويره بنماذج ARIMA أو Prophet بدلاً من المتوسط المتحرك البسيط
3. الحملات التسويقية تدعم WhatsApp عبر `sendSms` الموجود في `lib/sms.ts`
4. الكشك يمكن إضافة دعم العملات المتعددة أو شاشة دفع بطاقة

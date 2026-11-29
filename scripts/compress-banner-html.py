"""
إعادة بناء HTML مع الصورة 2 المضغوطة بدل الأصلية الكبيرة
"""
import base64
import re

# الصور المضغوطة
img2_b64 = base64.b64encode(open('/home/z/my-project/scripts/banner-assets/dish-mullah.png', 'rb').read()).decode('utf-8')
img3_b64 = base64.b64encode(open('/home/z/my-project/upload/3.png', 'rb').read()).decode('utf-8')
img4_b64 = base64.b64encode(open('/home/z/my-project/upload/4.png', 'rb').read()).decode('utf-8')

# قراءة HTML الحالي
with open('/home/z/my-project/scripts/banner-design.html', 'r', encoding='utf-8') as f:
    content = f.read()

# استبدال الصورة 2 - ابحث عن data:image/png;base64, وأطول سلسلة بعدها
# نمط: data:image/png;base64,iVBOR... (طويلة جداً)
pattern = r'data:image/png;base64,([A-Za-z0-9+/=]{50000,})'
matches = re.findall(pattern, content)
print(f"عدد الصور base64 الكبيرة: {len(matches)}")
for i, m in enumerate(matches):
    print(f"  صورة {i+1}: {len(m)} حرف")

# استبدال أكبر صورة (img2) بالنسخة المضغوطة
if matches:
    largest = max(matches, key=len)
    print(f"\nاستبدال الصورة الكبيرة ({len(largest)} → {len(img2_b64)} حرف)")
    content = content.replace(largest, img2_b64)

with open('/home/z/my-project/scripts/banner-design.html', 'w', encoding='utf-8') as f:
    f.write(content)

print(f"\n✅ تم حفظ HTML بحجم: {len(content)/1024/1024:.1f} MB")

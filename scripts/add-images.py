"""
تعديل banner-design.html:
1. إضافة 3 صور أطباق جديدة (ملاح لحم، قراصة وملاح، إنجيرا)
2. إضافة نص "مستعدون للقيام بتلبية وتحضير وليمة افراحكم" تحت "أكلات شعبية سودانية أصيلة"
3. تحويل الصور لـ base64 لتضمينها مباشرة في HTML
"""
import base64
import re

# تحويل الصور إلى base64
def image_to_base64(image_path):
    with open(image_path, 'rb') as f:
        return base64.b64encode(f.read()).decode('utf-8')

img2_b64 = image_to_base64('/home/z/my-project/upload/2.png')
img3_b64 = image_to_base64('/home/z/my-project/upload/3.png')
img4_b64 = image_to_base64('/home/z/my-project/upload/4.png')

print(f"✅ تم تحويل الصور لـ base64")
print(f"  صورة 2 (ملاح لحم): {len(img2_b64)} حرف")
print(f"  صورة 3 (قراصة وملاح): {len(img3_b64)} حرف")
print(f"  صورة 4 (إنجيرا): {len(img4_b64)} حرف")

# قراءة HTML
with open('/home/z/my-project/scripts/banner-design.html', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. تحديث شبكة الصور من 3 إلى 6 صور (مشاوي + سمك + عصائر + 3 صور جديدة)
# الصور الحالية:
# - مشاوي (من الإنترنت)
# - سمك مشوي (من الإنترنت)
# - عصائر طازجة (من الإنترنت)
# نضيف:
# - ملاح لحم (صورة 2 - base64)
# - قراصة وملاح (صورة 4 - base64)
# - ملاح الدجاج (صورة 3 - base64)

old_grid = """      <!-- شبكة 3 صور أطباق -->
      <div class="dishes-grid">
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/0b2de63b081e.jpg" alt="مشاوي">
          <div class="dish-overlay"></div>
          <div class="dish-label">مشاوي</div>
        </div>
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/4fdcfc5dd74b.jpg" alt="سمك مشوي">
          <div class="dish-overlay"></div>
          <div class="dish-label">سمك مشوي</div>
        </div>
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/c977708754c7.jpg" alt="عصائر">
          <div class="dish-overlay"></div>
          <div class="dish-label">عصائر طازجة</div>
        </div>
      </div>"""

new_grid = """      <!-- شبكة 6 صور أطباق -->
      <div class="dishes-grid">
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/0b2de63b081e.jpg" alt="مشاوي">
          <div class="dish-overlay"></div>
          <div class="dish-label">مشاوي</div>
        </div>
        <div class="dish-card">
          <img src="data:image/png;base64,__IMG2__" alt="ملاح لحم">
          <div class="dish-overlay"></div>
          <div class="dish-label">ملاح لحم</div>
        </div>
        <div class="dish-card">
          <img src="data:image/png;base64,__IMG4__" alt="قراصة وملاح">
          <div class="dish-overlay"></div>
          <div class="dish-label">قراصة وملاح</div>
        </div>
        <div class="dish-card">
          <img src="data:image/png;base64,__IMG3__" alt="ملاح الدجاج">
          <div class="dish-overlay"></div>
          <div class="dish-label">ملاح دجاج</div>
        </div>
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/4fdcfc5dd74b.jpg" alt="سمك مشوي">
          <div class="dish-overlay"></div>
          <div class="dish-label">سمك مشوي</div>
        </div>
        <div class="dish-card">
          <img src="https://z-cdn.chatglm.cn/image-search-mcp/images-ppt/c977708754c7.jpg" alt="عصائر">
          <div class="dish-overlay"></div>
          <div class="dish-label">عصائر طازجة</div>
        </div>
      </div>"""

new_grid = new_grid.replace('__IMG2__', img2_b64)
new_grid = new_grid.replace('__IMG3__', img3_b64)
new_grid = new_grid.replace('__IMG4__', img4_b64)

content = content.replace(old_grid, new_grid)
print("✅ تم تحديث شبكة الصور لتضم 6 صور")

# 2. تحديث CSS لشبكة 6 صور بدلاً من 3
content = content.replace(
    'grid-template-columns: repeat(5, 1fr);',
    'grid-template-columns: repeat(6, 1fr);'
)
print("✅ تم تحديث CSS لـ 6 أعمدة")

# 3. إضافة النص الجديد تحت "أكلات شعبية سودانية أصيلة"
# ابحث عن:
#   <div class="tagline-box">
#     <div class="tagline">أكلات شعبية سودانية أصيلة</div>
#   </div>
# وأضف بعده:
#   <div class="wedding-text">مستعدون للقيام بتلبية وتحضير وليمة افراحكم</div>

old_tagline = """        <div class="tagline-box">
          <div class="tagline">أكلات شعبية سودانية أصيلة</div>
        </div>"""

new_tagline = """        <div class="tagline-box">
          <div class="tagline">أكلات شعبية سودانية أصيلة</div>
        </div>
        <div class="wedding-text">مستعدون لتلبية وتحضير وليمة أفراحكم</div>"""

content = content.replace(old_tagline, new_tagline)
print("✅ تم إضافة نص 'وليمة أفراحكم'")

# 4. إضافة CSS لـ wedding-text
# قبل قسم marketing-slogan
wedding_css = """  /* نص وليمة الأفراح */
  .wedding-text {
    margin-top: 10px;
    font-family: 'Amiri', serif;
    font-size: 18px;
    font-weight: 700;
    color: #FFD700;
    text-shadow: 0 2px 4px rgba(0,0,0,0.7);
    line-height: 1.3;
    background: rgba(0,0,0,0.3);
    padding: 6px 14px;
    border-radius: 6px;
    border: 1px solid rgba(255,215,0,0.4);
    display: inline-block;
  }

  /* شعار تسويقي */"""

content = content.replace('  /* شعار تسويقي */', wedding_css)
print("✅ تم إضافة CSS لنص الوليمة")

# 5. تحديث شبكة الصور في الـ specialties bar لتشمل الأطباق الجديدة
old_specs = """    <div class="specialties-list">
      <span>مشويات</span>
      <span class="diamond">◆</span>
      <span>قراصة</span>
      <span class="diamond">◆</span>
      <span>فول</span>
      <span class="diamond">◆</span>
      <span>سمك مشوي</span>
      <span class="diamond">◆</span>
      <span>عصائر</span>
      <span class="diamond">◆</span>
      <span>حلويات</span>
      <span class="diamond">◆</span>
      <span>خبز</span>
    </div>"""

new_specs = """    <div class="specialties-list">
      <span>مشويات</span>
      <span class="diamond">◆</span>
      <span>ملاح</span>
      <span class="diamond">◆</span>
      <span>قراصة</span>
      <span class="diamond">◆</span>
      <span>سمك مشوي</span>
      <span class="diamond">◆</span>
      <span>عصائر</span>
      <span class="diamond">◆</span>
      <span>حلويات</span>
      <span class="diamond">◆</span>
      <span>خبز</span>
    </div>"""

content = content.replace(old_specs, new_specs)
print("✅ تم تحديث شريط التخصصات")

# حفظ الملف
with open('/home/z/my-project/scripts/banner-design.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("\n✅ تم حفظ كل التعديلات بنجاح!")

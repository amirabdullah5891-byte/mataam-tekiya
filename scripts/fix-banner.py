"""
تعديل banner-design.html:
1. حذف قسم QR Code كاملاً
2. استبداله بقسم خطوات الطلب مع رابط المنيو
3. تحديث CSS - إزالة qr-section وإضافة menu-steps-section
"""
import re

with open('/home/z/my-project/scripts/banner-design.html', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. حذف قسم QR Code بالكامل (من <!-- يمين: QR Code --> إلى نهاية الـ qr-section)
qr_pattern = r'\n        <!-- يمين: QR Code -->\n        <div class="qr-section">.*?</div>\n\n      </div>'
# طريقة أبسط: حذف من <div class="qr-section"> إلى الإغلاق
qr_block_pattern = r'\n        <!-- يمين: QR Code -->\n        <div class="qr-section">.*?</div>\n        </div>\n'
content_new = re.sub(qr_block_pattern, '', content, flags=re.DOTALL)

if content_new == content:
    # جرّب نمط مختلف
    qr_block_pattern = r'<!-- يمين: QR Code -->.*?</div>\n        </div>\n'
    content_new = re.sub(qr_block_pattern, '', content, flags=re.DOTALL)

content = content_new

# 2. إضافة قسم خطوات الطلب بعد واتساب (قبل إغلاق contact-section)
# ابحث عن </div>\n\n      </div>\n\n    </div>\n\n  </div>\n\n  <!-- الشريط السفلي
# سنضيف القسم قبل </div> الأولى من contact-section

menu_steps_html = '''
        <!-- يمين: خطوات الطلب من المنيو الإلكتروني -->
        <div class="menu-steps-section">
          <div class="menu-steps-title">
            <svg viewBox="0 0 24 24"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>
            للطلب من المنيو
          </div>
          <div class="menu-steps-list">
            <div class="menu-step">١. ادخل الرابط بالأسفل</div>
            <div class="menu-step">٢. اختر أطباقك المفضلة</div>
            <div class="menu-step">٣. أرسل طلبك مباشرة</div>
          </div>
          <div class="menu-url-box">
            <div class="menu-url-label">رابط المنيو الإلكتروني</div>
            <div class="menu-url">mataam-tekiya.vercel.app/menu</div>
          </div>
        </div>

      </div>'''

# استبدال آخر </div> قبل </div> الرئيسي بـ menu_steps_html
# نبحث عن النمط: whatsapp-row div closing ثم إغلاق contact-section
# النمط في الملف: </div>\n        </div>\n\n      </div>\n\n    </div>
# سنضيف menu_steps_html قبل </div>\n\n      </div> (إغلاق contact-section)

# البحث عن: </div>\n        </div>\n\n      </div>\n\n    </div>\n\n  </div>\n\n  <!-- الشريط
pattern = r'(</div>\n        </div>\n\n)(      </div>\n\n    </div>\n\n  </div>\n\n  <!-- الشريط)'
replacement = r'\1' + menu_steps_html + r'\n\n\2'
content_new = re.sub(pattern, replacement, content)

if content_new == content:
    print("⚠️ لم يتم العثور على النمط، جرّب نمط مختلف")
    # ابحث يدوياً
    idx = content.find('      </div>\n\n    </div>\n\n  </div>\n\n  <!-- الشريط السفلي')
    print(f"idx = {idx}")
else:
    content = content_new
    print("✅ تم إضافة قسم خطوات الطلب")

# 3. تحديث CSS - إزالة QR styles وإضافة menu-steps styles
# إضافة CSS جديد قبل /* ============ الشريط السفلي
menu_css = '''
  /* ============ قسم خطوات الطلب من المنيو ============ */
  .menu-steps-section {
    background: linear-gradient(135deg, rgba(255,215,0,0.18), rgba(184,134,11,0.3));
    border: 3px solid #FFD700;
    border-radius: 12px;
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 6px 18px rgba(0,0,0,0.4);
  }

  .menu-steps-title {
    font-family: 'Cairo', sans-serif;
    font-size: 22px;
    font-weight: 700;
    color: #FFD700;
    margin-bottom: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    text-align: center;
  }
  .menu-steps-title svg { width: 26px; height: 26px; fill: #FF6B35; }

  .menu-steps-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 4px 0;
  }

  .menu-step {
    font-family: 'Cairo', sans-serif;
    font-size: 17px;
    font-weight: 600;
    color: #FFF8DC;
    text-align: right;
    padding-right: 10px;
    border-right: 2px solid #FFD700;
    line-height: 1.3;
  }

  .menu-url-box {
    background: rgba(0,0,0,0.4);
    border-radius: 8px;
    padding: 8px 10px;
    text-align: center;
    margin-top: 6px;
    border: 1.5px solid #FF6B35;
  }

  .menu-url-label {
    font-family: 'Cairo', sans-serif;
    font-size: 14px;
    font-weight: 600;
    color: #FFD700;
    margin-bottom: 2px;
  }

  .menu-url {
    font-family: 'Cairo', sans-serif;
    font-size: 18px;
    font-weight: 900;
    color: #FFF;
    direction: ltr;
    letter-spacing: 0.5px;
    text-shadow: 0 1px 3px rgba(0,0,0,0.8);
  }

'''

content = content.replace(
    '  /* ============ الشريط السفلي - التخصصات ============ */',
    menu_css + '  /* ============ الشريط السفلي - التخصصات ============ */'
)

# 4. تحديث قسم التواصل ليصبح عمودين بدلاً من 1.3fr 0.8fr
content = content.replace(
    'grid-template-columns: 1.3fr 0.8fr;',
    'grid-template-columns: 1fr 1fr;'
)

with open('/home/z/my-project/scripts/banner-design.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ تم حفظ كل التعديلات")
print("- حذف QR Code")
print("- إضافة قسم خطوات الطلب مع رابط المنيو")
print("- تحديث CSS")
print("- تحديث توزيع الأعمدة")

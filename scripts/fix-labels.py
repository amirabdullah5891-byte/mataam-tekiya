"""
تعديل التسميات في banner-design.html:
- 'ملاح لحم' → 'شوربة لحم وكوارع'
- 'ملاح دجاج' → 'دمعة فراخ'
"""
with open('/home/z/my-project/scripts/banner-design.html', 'r', encoding='utf-8') as f:
    content = f.read()

# التغييرات
changes = [
    ("label: 'ملاح لحم'", "label: 'شوربة لحم وكوارع'"),
    ("label: 'ملاح دجاج'", "label: 'دمعة فراخ'"),
]

for old, new in changes:
    if old in content:
        content = content.replace(old, new)
        print(f"✅ تم: '{old}' → '{new}'")
    else:
        print(f"⚠️ لم يوجد: '{old}'")

with open('/home/z/my-project/scripts/banner-design.html', 'w', encoding='utf-8') as f:
    f.write(content)

print("\n✅ تم حفظ التعديلات")

"""
استبدال العناصر النائبة بالصور base64
"""
import base64

# الصور المضغوطة
def img_to_b64(path):
    with open(path, 'rb') as f:
        return f'data:image/png;base64,' + base64.b64encode(f.read()).decode('utf-8')

img2_b64 = img_to_b64('/home/z/my-project/scripts/banner-assets/dish-mullah.png')
img3_b64 = img_to_b64('/home/z/my-project/upload/3.png')
img4_b64 = img_to_b64('/home/z/my-project/upload/4.png')

# قراءة HTML
with open('/home/z/my-project/scripts/banner-design.html', 'r', encoding='utf-8') as f:
    content = f.read()

# استبدال العناصر النائبة
content = content.replace('__IMG2_BASE64__', img2_b64)
content = content.replace('__IMG3_BASE64__', img3_b64)
content = content.replace('__IMG4_BASE64__', img4_b64)

with open('/home/z/my-project/scripts/banner-design.html', 'w', encoding='utf-8') as f:
    f.write(content)

print(f"✅ تم استبدال الصور في HTML")
print(f"حجم HTML: {len(content)/1024/1024:.2f} MB")

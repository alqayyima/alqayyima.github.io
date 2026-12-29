# المکتبۃ الجامعۃ

منہاج بکس، المکتبۃ الباسقۃ اور دعوتِ اسلامی کی لائبریری کی کتب ایک ہی کتب خانے میں: اردو، عربی، انگریزی، ہندی اور 41 دیگر زبانیں۔ نہ ڈیٹابیس چاہیے، نہ کوئی npm پیکج۔ صرف Node 18 یا اس سے نیا۔

## GitHub Pages (https://alqayyima.github.io)

1. Repository کا نام `alqayyima.github.io` رکھیں، Public۔
2. یہ تمام فائلیں `main` برانچ میں ڈالیں، `.github` فولڈر سمیت۔
3. Settings، پھر Pages، پھر Source میں "GitHub Actions" چنیں۔
4. Actions ٹیب میں "Build and deploy" چلائیں۔

اس کے بعد سائٹ ہر تبدیلی پر اور روزانہ رات 3:47 بجے خود تازہ ہوتی ہے۔

## فوراً چلانا

`node build.mjs` چلائیں اور `dist/` فولڈر کسی بھی سرور پر اپ لوڈ کر دیں۔ باقی کتب کی فہرست براہِ راست اصل سائٹ سے لوڈ ہوگی۔

## اپنی نقل رکھنا (بہتر طریقہ)

```bash
node import.mjs
node build.mjs
```

پہلی کمانڈ پوری فہرست `data/feed/` میں محفوظ کرتی ہے، پھر سائٹ دوسرے سرور کی محتاج نہیں رہتی۔ روزانہ تازہ کرنے کے لیے cron:

```
30 3 * * * cd /var/www/library-src && node import.mjs && node build.mjs && rsync -a --delete dist/ /var/www/library/
```

## لائیو کرنے سے پہلے

1. `data/site.json` میں `url` ابھی https://alqayyima.github.io ہے۔ ڈومین بدلے تو اسے بھی بدلیں۔
2. کسی مسلک کی کتب نہ دکھانی ہوں تو `feed.hideMaslak` میں لکھیں۔ ایک زمرہ پہلے سے ہٹا ہوا ہے۔
   ممکنہ قدریں: ahlesunnat, deobandi, ahlehadith, shia, ghair_muslim, other, none
3. المکتبۃ الباسقۃ کے کوڈ اور ڈیٹا کے ساتھ کوئی لائسنس درج نہیں۔ ان سے تحریری اجازت لے لیں۔

## منہاج بکس کی کتاب شامل کرنا

`data/books.csv` میں ایک سطر بڑھائیں اور دوبارہ `node build.mjs` چلائیں۔ غلطی سطر نمبر کے ساتھ بتائی جائے گی۔

- لازم: id (انگریزی حروف، ہندسے، hyphen)، subject اور author (`site.json` میں موجود)، title_ur، title_en، lang، source
- اختیاری: pages، published، cover، pdf، read، section (silsila یا arbaeen)، toc (ابواب کے درمیان space، pipe، space)

## Nginx

```nginx
server {
  listen 80;
  server_name library.example.org;
  root /var/www/library;
  error_page 404 /404.html;
  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml application/xml;
  location / { try_files $uri $uri/ =404; }
  location /fonts/ { expires 1y; add_header Cache-Control "public, immutable"; }
}
```

gzip لازمی رکھیں، اردو فہرست تقریباً 20 MB کی ہے۔

## فائلیں

- `dawat.mjs`: دعوتِ اسلامی کی وہ کتب لانا جو فہرست میں نہیں
- `minhaj.mjs`: منہاج بکس کی تمام کتب سائٹ میپ سے لانا؛ `data/books.csv` کی سطر کو ترجیح رہتی ہے
- `data/readmaududi.json`: ریڈ مودودی کی 303 کتب، صرف نام اور لنک۔ ان کی شرائط کے مطابق سرورق، متن اور فائلیں شامل نہیں، نئی کتب ہاتھ سے بڑھائیں
- `shia.mjs`: شیعہ بکس کی فہرست روزانہ لانا
- `hide.mjs`: ہٹائی گئی کتب کی پہچان
- `src/view.js`: تمام صفحات کا HTML
- `src/app.js`: نیویگیشن، فلٹر، میری فہرست
- `src/rows.js`: دونوں فہرستوں کو یکجا کرنا
- `src/search.js`: اردو، عربی اور رومن تلاش
- `src/i18n.js`: اردو، عربی اور انگریزی متن
- `src/style.css`: ڈیزائن

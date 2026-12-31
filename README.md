# تريكس

## [⬇ حمّل تريكس للجوال (أندرويد)](https://github.com/hoda0106-stack/Trix/raw/main/Trix-Android.apk)

1. افتح الملف بعد اكتمال التنزيل، وحجمه نحو 103 ميجابايت.
2. إذا طلب الجوال إذناً، فعّل «السماح من هذا المصدر» ثم اضغط «تثبيت».
3. إذا ظهر تحذير من «Play للحماية»، فذلك لأن التطبيق ليس من متجر جوجل.

يحتاج أندرويد 8 أو أحدث. لا يعمل على الآيفون.

## تريكس للكمبيوتر
- **[⬇ ويندوز 10 و11](https://github.com/hoda0106-stack/Trix/raw/main/Trix-Windows-10-11.exe)** (97 ميجابايت)
- **[⬇ ويندوز 7](https://github.com/hoda0106-stack/Trix/raw/main/Trix-Windows-7.exe)** (66 ميجابايت)، ولويندوز 8 و10 بنظام 32 بت. محركه قديم ولا تصله تحديثات أمان.

إذا ظهر «قام ويندوز بحماية جهازك»، فاضغط «مزيد من المعلومات» ثم «التشغيل على أي حال».

## عن تريكس
متصفح للكمبيوتر مبني على كروميوم (Electron)، ونسخة أندرويد مبنية على محرك جيكو (GeckoView). تطوير أحمد شاكر عياش.

## ما فيه
- 90 إضافة مدمجة، ومتجر كروم الإلكتروني: افتح أي إضافة واضغط «الإضافة إلى Trix».
- حفظ كلمات السر مشفّرة وتعبئتها، ونقلها من كروم عبر ملف CSV.
- شاشة مصغرة تبقى فوق كل البرامج (Alt+M).
- النقل من كروم وبريف وإيدج وأوبرا وفايرفوكس: المفضلة والسجل وتسجيل الدخول وكلمات السر.
- 9 ألعاب صغيرة، ووضع الجوال، ومانع إعلانات ومتتبعات.
- 31 لغة للواجهة. العربية والإنجليزية كاملتان، والبقية للأوامر الأساسية وما عداها بالإنجليزية.
- شاشة ترحيب تظهر مرة واحدة عند أول تشغيل.

## التشغيل من الكود (ويندوز أو ماك أو لينكس)
ثبّت Node.js ثم نفّذ داخل المجلد:

    npm install
    npm start

## أوامر أخرى
- `npm run dist:win` نسخة ويندوز مضغوطة، و`npm run dist:installer` مثبّت (من جهاز ويندوز).
- `npm run dist:mac` و`npm run dist:linux`.
- `npm run filters` تحديث قوائم الحجب.
- `npm run lang` بناء الترجمات من `lib/lang/`.
- `npm run mobile` تجهيز ملفات نسخة الجوال، ثم من `mobile/android`: `gradle :app:assembleArm64Release`. التوقيع بمتغيري `TRIX_KEY` و`TRIX_PASS`.
- `node test/android.js start page mini` فحص النسخة التجريبية على محاكٍ.
- `npm test` الفحوص (يحتاج Playwright).

## الملفات
`main.js` النافذة والشبكة والأذونات، `preload-page.js` إضافات الصفحات، `ui/` الواجهة، `lib/shield.js` الدرع، `ui/catalog.js` قائمة الإضافات.

`mobile/ext/` إضافة الدرع لمحرك الجوال، `mobile/ui/` واجهة الجوال فوق نفس ملفات `ui/`، `mobile/android/` التطبيق الأصلي.

## الحقوق
قوائم الحجب: EasyList وEasyPrivacy وuBlock Origin وPeter Lowe. الأيقونات: Lucide. شعارات المواقع: Simple Icons، وهي ملك لأصحابها. دعم إضافات كروم: electron-chrome-extensions وelectron-chrome-web-store. الخطوط: Alexandria وIBM Plex Sans Arabic.

## ملف التثبيت لويندوز 7 و10 و11
- `legacy/`: نسخة بمحرك Electron 22 لويندوز 7 و8 و10 (32 بت). `cd legacy && npm install && node build.js && ../node_modules/.bin/electron-builder --win dir --ia32`
- النسخة الحديثة: `electron-builder --win dir --x64 -c.directories.output=<مجلد>`
- المثبّتان (من مجلد `installer`): `makensis -DOLD=../legacy/out/win-ia32-unpacked -DOUT=../dist/Trix-Windows-7.exe trix.nsi`، وللحديث: اضغط مجلد `win-unpacked` إلى `app.7z` ثم `makensis -DNEW=app.7z -DPLUG=<مجلد nsis7z.dll> -DOUT=../dist/Trix-Windows-10-11.exe trix.nsi`

## الرخصة
تريكس برخصة GPL-3.0 أو أحدث (انظر `LICENSE`). محرك الجوال GeckoView من موزيلا برخصة MPL-2.0، وكوده في https://searchfox.org/mozilla-central/source/mobile/android/geckoview.

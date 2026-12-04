# تطبيق «محاسبتي» — حاسب نفسك قبل أن تُحاسب

تطبيق ويب عربي (RTL) متعدد المستخدمين لمتابعة العبادات والعادات والمهام ومحاسبة النفس قبل النوم، مبني بـ HTML و CSS و JavaScript خام مع Supabase و Netlify.

## خطوات التجهيز والنشر

### 1) إعداد Supabase
1. أنشئ مشروعًا جديدًا في [Supabase](https://supabase.com).
2. افتح **SQL Editor** والصق كامل محتوى `supabase/schema.sql` ثم نفّذه.
3. أضف بريد المشرف الأول في جدول `bootstrap_admins`:
   ```sql
   INSERT INTO public.bootstrap_admins (email) VALUES ('your-admin-email@example.com');
   ```
4. من **Project Settings → API** انسخ `Project URL` و `Publishable / anon key` وضعهما في `site/js/config.js` (لا تضع `service_role` أبدًا).
5. من **Authentication → URL Configuration** أضف رابط موقعك على Netlify في `Site URL` و `Redirect URLs` حتى تعمل استعادة كلمة المرور.

### 2) النشر على Netlify
1. ارفع المجلد إلى GitHub أو اسحبه مباشرة إلى Netlify.
2. ملف `netlify.toml` مضبوط تلقائيًا على مجلد النشر `site` وملف `site/_headers` يطبّق ترويسات الأمان وCSP.
3. سجّل أول حساب ببريد المشرف الذي أضفته في الخطوة (3) ليحصل تلقائيًا على دور **مشرف**.

# منصة دَرب — Node.js + Express + SQLite (المدمجة في Node)
يلزم Node.js 22.13 أو أحدث (`node -v`).

## التشغيل
```
npm install      # express فقط، بدون مكتبات تحتاج ترجمة
npm start          # http://localhost:3000
```
حسابات تجريبية: `student@darb.test / Student123` — `teacher@darb.test / Teacher123`

## ملفات المشروع
- `db.js`      — جداول SQLite + بيانات أولية (seed) + `reset()`
- `server.js`  — واجهة REST API + تقديم ملفات الواجهة
- `public/index.html` — الواجهة (تستدعي الـ API)

## أهم الـ endpoints
| الطريقة | المسار | الوصف |
|---|---|---|
| POST | /api/login | دخول، يرجع token |
| GET | /api/courses | كل الدورات |
| GET | /api/courses/:id | تفاصيل دورة |
| POST | /api/courses/:id/enroll | تسجيل طالب |
| POST | /api/courses/:id/lessons/:pos/complete | إنهاء درس |
| POST | /api/courses/:id/quiz | إرسال اختبار `{answers:[...]}` |
| GET | /api/my-courses | دورات الطالب |
| POST | /api/courses | إضافة دورة (معلّم) |
| GET | /api/teacher/courses | دورات المعلّم |
| POST | /api/test/reset | إعادة الداتا للحالة الأولى (للأتمتة، معطّل مع NODE_ENV=production) |
| POST | /api/register | إنشاء حساب طالب |
| POST | /api/change-password | تغيير كلمة المرور `{current,next}` |
| PUT | /api/courses/:id | تعديل دورة (معلّم صاحبها) مع الدروس والأسئلة |
| DELETE | /api/courses/:id | حذف دورة |
| GET | /api/teacher/courses/:id | تفاصيل الدورة للمعلّم + قائمة الطلاب |
| DELETE | /api/courses/:id/enroll | إلغاء تسجيل الطالب |

الأمان: الـ token ينتهي بعد ٢٤ ساعة، وبعد ٥ محاولات دخول فاشلة لنفس البريد يُحظر الدخول ١٥ دقيقة.

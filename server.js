const express = require('express'), path = require('path'), crypto = require('crypto');
const { db, verify, hash, reset } = require('./db');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const wrap = f => (q, s, n) => { try { f(q, s, n); } catch (e) { console.error(e); s.status(500).json({ error: 'خطأ في الخادم' }); } };
const auth = role => (q, s, n) => {
  const t = (q.headers.authorization || '').replace('Bearer ', '');
  const u = t && db.prepare('SELECT u.id,u.email,u.name,u.role FROM sessions x JOIN users u ON u.id=x.user_id WHERE x.token=? AND x.created>?').get(t, Date.now() - 864e5);
  if (!u) return s.status(401).json({ error: 'سجّل الدخول أولًا' });
  if (role && u.role !== role) return s.status(403).json({ error: 'غير مصرّح لك بهذا الإجراء' });
  q.user = u; n();
};
const enrolled = (uid, cid) => db.prepare('SELECT * FROM enrollments WHERE user_id=? AND course_id=?').get(uid, cid);
const nLessons = cid => db.prepare('SELECT COUNT(*) n FROM lessons WHERE course_id=?').get(cid).n;

// ---- Auth
const fails = new Map();
const newSession = uid => { const t = crypto.randomBytes(24).toString('hex'); db.prepare('INSERT INTO sessions(token,user_id,created) VALUES(?,?,?)').run(t, uid, Date.now()); return t; };
const PASS_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
app.post('/api/login', wrap((q, s) => {
  const { email = '', password = '' } = q.body, e = String(email).trim().toLowerCase(), now = Date.now();
  const f = (fails.get(e) || []).filter(x => now - x < 9e5);
  if (f.length >= 5) return s.status(429).json({ error: 'محاولات كثيرة. حاول بعد ١٥ دقيقة.' });
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(e);
  if (!u || !verify(String(password), u.pass)) { f.push(now); fails.set(e, f); return s.status(401).json({ error: 'البريد أو كلمة المرور غير صحيحة.' }); }
  fails.delete(e);
  s.json({ token: newSession(u.id), user: { id: u.id, email: u.email, name: u.name, role: u.role } });
}));
app.post('/api/register', wrap((q, s) => {
  const name = String(q.body.name || '').trim(), email = String(q.body.email || '').trim().toLowerCase(), pw = String(q.body.password || '');
  if (name.length < 2) return s.status(400).json({ error: 'أدخل اسمًا من حرفين على الأقل.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return s.status(400).json({ error: 'البريد الإلكتروني غير صالح.' });
  if (!PASS_RE.test(pw)) return s.status(400).json({ error: 'كلمة المرور يجب أن تكون ٨ أحرف على الأقل وتحتوي حرفًا ورقمًا.' });
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return s.status(409).json({ error: 'هذا البريد مسجّل مسبقًا.' });
  const id = db.prepare('INSERT INTO users(email,name,role,pass) VALUES(?,?,?,?)').run(email, name, 'student', hash(pw)).lastInsertRowid;
  s.status(201).json({ token: newSession(id), user: { id, email, name, role: 'student' } });
}));
app.post('/api/change-password', auth(), wrap((q, s) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(q.user.id), { current = '', next = '' } = q.body;
  if (!verify(String(current), u.pass)) return s.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
  if (!PASS_RE.test(String(next))) return s.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون ٨ أحرف على الأقل وتحتوي حرفًا ورقمًا.' });
  db.prepare('UPDATE users SET pass=? WHERE id=?').run(hash(String(next)), u.id); s.json({ ok: true });
}));
app.post('/api/logout', auth(), wrap((q, s) => {
  db.prepare('DELETE FROM sessions WHERE token=?').run(q.headers.authorization.replace('Bearer ', '')); s.json({ ok: true });
}));
app.get('/api/me', auth(), (q, s) => s.json(q.user));

// ---- Courses
app.get('/api/courses', auth(), wrap((q, s) => {
  const rows = db.prepare('SELECT c.id,c.title,c.descr,(SELECT COUNT(*) FROM lessons WHERE course_id=c.id) lessons FROM courses c ORDER BY c.id').all();
  s.json(rows.map(c => ({ ...c, enrolled: !!enrolled(q.user.id, c.id) })));
}));

app.get('/api/courses/:id', auth(), wrap((q, s) => {
  const c = db.prepare('SELECT id,title,descr,teacher_id FROM courses WHERE id=?').get(q.params.id);
  if (!c) return s.status(404).json({ error: 'الدورة غير موجودة' });
  const en = enrolled(q.user.id, c.id), full = en || q.user.role === 'teacher';
  const lessons = db.prepare('SELECT pos,title,body FROM lessons WHERE course_id=? ORDER BY pos').all(c.id)
    .map(l => full ? l : { pos: l.pos, title: l.title });
  const done = en ? db.prepare('SELECT lesson_pos FROM progress WHERE user_id=? AND course_id=?').all(q.user.id, c.id).map(r => r.lesson_pos) : [];
  const quiz = en ? db.prepare('SELECT pos,q,options FROM questions WHERE course_id=? ORDER BY pos').all(c.id).map(r => ({ ...r, options: JSON.parse(r.options) })) : [];
  s.json({ id: c.id, title: c.title, descr: c.descr, enrolled: !!en, score: en ? en.score : null, lessons, done, quiz });
}));

const writeCourse = db.transaction((cid, b) => {
  const oldQ = JSON.stringify(db.prepare('SELECT q,options,answer FROM questions WHERE course_id=? ORDER BY pos').all(cid));
  db.prepare('UPDATE courses SET title=?,descr=? WHERE id=?').run(b.title.trim(), String(b.descr || '').trim(), cid);
  db.prepare('DELETE FROM lessons WHERE course_id=?').run(cid); db.prepare('DELETE FROM questions WHERE course_id=?').run(cid);
  b.lessons.forEach((l, i) => db.prepare('INSERT INTO lessons(course_id,pos,title,body) VALUES(?,?,?,?)').run(cid, i, l.title, l.body || ''));
  (b.quiz || []).forEach((x, i) => db.prepare('INSERT INTO questions(course_id,pos,q,options,answer) VALUES(?,?,?,?,?)').run(cid, i, x.q, JSON.stringify(x.options), x.answer));
  db.prepare('DELETE FROM progress WHERE course_id=? AND lesson_pos>=?').run(cid, b.lessons.length);
  if (oldQ !== JSON.stringify(db.prepare('SELECT q,options,answer FROM questions WHERE course_id=? ORDER BY pos').all(cid))) db.prepare('UPDATE enrollments SET score=NULL WHERE course_id=?').run(cid);
});
const checkCourse = b => {
  if (!String(b.title || '').trim() || !Array.isArray(b.lessons) || !b.lessons.length || b.lessons.some(l => !String(l.title || '').trim())) return 'أدخل عنوان الدورة ودرسًا واحدًا على الأقل.';
  if ((b.quiz || []).some(x => !String(x.q || '').trim() || !Array.isArray(x.options) || x.options.length < 2 || !Number.isInteger(x.answer) || x.answer < 0 || x.answer >= x.options.length)) return 'سؤال غير صالح: اكتب خيارين على الأقل ورقم إجابة صحيحًا.';
  return null;
};
const owned = (q, s) => { const c = db.prepare('SELECT * FROM courses WHERE id=?').get(q.params.id); if (!c) { s.status(404).json({ error: 'الدورة غير موجودة' }); return null; } if (c.teacher_id !== q.user.id) { s.status(403).json({ error: 'هذه الدورة ليست لك' }); return null; } return c; };

app.post('/api/courses', auth('teacher'), wrap((q, s) => {
  const err = checkCourse(q.body); if (err) return s.status(400).json({ error: err });
  const id = db.prepare('INSERT INTO courses(title,descr,teacher_id) VALUES(?,?,?)').run('x', '', q.user.id).lastInsertRowid;
  writeCourse(id, q.body); s.status(201).json({ id });
}));
app.put('/api/courses/:id', auth('teacher'), wrap((q, s) => {
  const c = owned(q, s); if (!c) return;
  const err = checkCourse(q.body); if (err) return s.status(400).json({ error: err });
  writeCourse(c.id, q.body); s.json({ ok: true });
}));
app.delete('/api/courses/:id', auth('teacher'), wrap((q, s) => {
  const c = owned(q, s); if (!c) return;
  db.prepare('DELETE FROM progress WHERE course_id=?').run(c.id); db.prepare('DELETE FROM enrollments WHERE course_id=?').run(c.id);
  db.prepare('DELETE FROM courses WHERE id=?').run(c.id); s.json({ ok: true });
}));
app.get('/api/teacher/courses/:id', auth('teacher'), wrap((q, s) => {
  const c = owned(q, s); if (!c) return;
  const lessons = db.prepare('SELECT pos,title,body FROM lessons WHERE course_id=? ORDER BY pos').all(c.id);
  const quiz = db.prepare('SELECT q,options,answer FROM questions WHERE course_id=? ORDER BY pos').all(c.id).map(x => ({ ...x, options: JSON.parse(x.options) }));
  const students = db.prepare(`SELECT u.name,u.email,e.score,(SELECT COUNT(*) FROM progress p WHERE p.user_id=u.id AND p.course_id=e.course_id) done
    FROM enrollments e JOIN users u ON u.id=e.user_id WHERE e.course_id=?`).all(c.id)
    .map(x => ({ name: x.name, email: x.email, score: x.score, progress: Math.round(x.done / lessons.length * 100) }));
  s.json({ id: c.id, title: c.title, descr: c.descr, lessons, quiz, students });
}));
app.get('/api/teacher/courses', auth('teacher'), wrap((q, s) => {
  s.json(db.prepare(`SELECT c.id,c.title,(SELECT COUNT(*) FROM lessons WHERE course_id=c.id) lessons,
    (SELECT COUNT(*) FROM enrollments WHERE course_id=c.id) students FROM courses c WHERE teacher_id=? ORDER BY c.id`).all(q.user.id));
}));

// ---- Student actions
app.post('/api/courses/:id/enroll', auth('student'), wrap((q, s) => {
  if (!db.prepare('SELECT 1 FROM courses WHERE id=?').get(q.params.id)) return s.status(404).json({ error: 'الدورة غير موجودة' });
  db.prepare('INSERT OR IGNORE INTO enrollments(user_id,course_id) VALUES(?,?)').run(q.user.id, q.params.id);
  s.json({ ok: true });
}));

app.get('/api/my-courses', auth('student'), wrap((q, s) => {
  const rows = db.prepare('SELECT c.id,c.title,e.score FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=? ORDER BY c.id').all(q.user.id);
  s.json(rows.map(r => {
    const d = db.prepare('SELECT COUNT(*) n FROM progress WHERE user_id=? AND course_id=?').get(q.user.id, r.id).n;
    return { ...r, progress: Math.round(d / nLessons(r.id) * 100) };
  }));
}));

app.post('/api/courses/:id/lessons/:pos/complete', auth('student'), wrap((q, s) => {
  if (!enrolled(q.user.id, q.params.id)) return s.status(403).json({ error: 'سجّل في الدورة أولًا' });
  if (!db.prepare('SELECT 1 FROM lessons WHERE course_id=? AND pos=?').get(q.params.id, q.params.pos)) return s.status(404).json({ error: 'الدرس غير موجود' });
  db.prepare('INSERT OR IGNORE INTO progress VALUES(?,?,?)').run(q.user.id, q.params.id, q.params.pos);
  s.json({ ok: true });
}));

app.post('/api/courses/:id/quiz', auth('student'), wrap((q, s) => {
  if (!enrolled(q.user.id, q.params.id)) return s.status(403).json({ error: 'سجّل في الدورة أولًا' });
  const qs = db.prepare('SELECT answer FROM questions WHERE course_id=? ORDER BY pos').all(q.params.id);
  const a = q.body.answers;
  if (!Array.isArray(a) || a.length !== qs.length || a.some(x => x === null || x === undefined)) return s.status(400).json({ error: 'أجب عن كل الأسئلة قبل الإرسال.' });
  const score = Math.round(qs.filter((x, i) => +a[i] === x.answer).length / qs.length * 100);
  db.prepare('UPDATE enrollments SET score=? WHERE user_id=? AND course_id=?').run(score, q.user.id, q.params.id);
  s.json({ score });
}));

app.delete('/api/courses/:id/enroll', auth('student'), wrap((q, s) => {
  db.prepare('DELETE FROM progress WHERE user_id=? AND course_id=?').run(q.user.id, q.params.id);
  db.prepare('DELETE FROM enrollments WHERE user_id=? AND course_id=?').run(q.user.id, q.params.id); s.json({ ok: true });
}));

// ---- Test helper: resets DB to seed state (disabled in production)
if (process.env.NODE_ENV !== 'production')
  app.post('/api/test/reset', wrap((q, s) => { reset(); fails.clear(); s.json({ ok: true }); }));

const PORT = process.env.PORT || 3000;
if (require.main === module) app.listen(PORT, () => console.log('Darb running on http://localhost:' + PORT));
module.exports = app;

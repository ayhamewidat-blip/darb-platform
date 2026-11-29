const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const db = new DatabaseSync(process.env.DB_FILE || 'darb.db');
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.transaction = fn => (...a) => { db.exec('BEGIN'); try { const r = fn(...a); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, role TEXT, pass TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), created INTEGER);
CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY, title TEXT, descr TEXT, teacher_id INTEGER REFERENCES users(id));
CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE, pos INTEGER, title TEXT, body TEXT);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE, pos INTEGER, q TEXT, options TEXT, answer INTEGER);
CREATE TABLE IF NOT EXISTS enrollments(user_id INTEGER, course_id INTEGER, score INTEGER, PRIMARY KEY(user_id,course_id));
CREATE TABLE IF NOT EXISTS progress(user_id INTEGER, course_id INTEGER, lesson_pos INTEGER, PRIMARY KEY(user_id,course_id,lesson_pos));
`);

try { db.exec('ALTER TABLE sessions ADD COLUMN created INTEGER'); } catch (e) {}
const hash = p => { const s = crypto.randomBytes(8).toString('hex'); return s + ':' + crypto.scryptSync(p, s, 32).toString('hex'); };
const verify = (p, h) => { const [s, k] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(k, 'hex'), crypto.scryptSync(p, s, 32)); };

function reset() {
  db.exec('DELETE FROM progress;DELETE FROM enrollments;DELETE FROM questions;DELETE FROM lessons;DELETE FROM courses;DELETE FROM sessions;DELETE FROM users;');
  const u = db.prepare('INSERT INTO users(email,name,role,pass) VALUES(?,?,?,?)');
  u.run('student@darb.test', 'سارة الطالبة', 'student', hash('Student123'));
  const t = u.run('teacher@darb.test', 'أ. خالد المعلّم', 'teacher', hash('Teacher123')).lastInsertRowid;
  const addC = (title, descr, lessons, quiz) => {
    const id = db.prepare('INSERT INTO courses(title,descr,teacher_id) VALUES(?,?,?)').run(title, descr, t).lastInsertRowid;
    lessons.forEach((l, i) => db.prepare('INSERT INTO lessons(course_id,pos,title,body) VALUES(?,?,?,?)').run(id, i, l[0], l[1]));
    quiz.forEach((q, i) => db.prepare('INSERT INTO questions(course_id,pos,q,options,answer) VALUES(?,?,?,?,?)').run(id, i, q[0], JSON.stringify(q[1]), q[2]));
  };
  addC('أساسيات الرياضيات', 'الأعداد والكسور والنسب بأسلوب مبسّط.',
    [['الأعداد الصحيحة', 'الأعداد الصحيحة تشمل الموجب والسالب والصفر.'], ['الكسور', 'الكسر يعبّر عن جزء من كل، مثل ٣/٤.'], ['النسبة المئوية', 'النسبة المئوية هي كسر مقامه ١٠٠.']],
    [['ما ناتج ٥ + (-٣)؟', ['٢', '٨', '-٢'], 0], ['٥٠٪ تساوي كسر؟', ['١/٤', '١/٢', '٢/٣'], 1]]);
  addC('مقدمة في البرمجة', 'المتغيرات والشروط والحلقات من الصفر.',
    [['ما هو المتغير؟', 'المتغير مكان في الذاكرة نخزّن فيه قيمة.'], ['الشروط', 'نستخدم if لتنفيذ شيفرة عند تحقق شرط.']],
    [['أي كلمة تُستخدم للشرط؟', ['for', 'if', 'let'], 1]]);
}
if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) reset();
module.exports = { db, verify, hash, reset };

const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/test/reset');
  await page.goto('/');
});

test('الطالب ما يشوف أدوات إدارة الدورات', async ({ page }) => {
  await page.getByTestId('login-email').fill('student@darb.test');
  await page.getByTestId('login-password').fill('Student123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('course-list')).toBeVisible();

  await expect(page.getByTestId('nav-manage')).toHaveCount(0);
  await expect(page.getByTestId('new-course-btn')).toHaveCount(0);
  await expect(page.getByTestId('nav-mine')).toBeVisible();
});

test('الخادم يرفض محاولة الطالب إضافة دورة', async ({ request }) => {
  const login = await request.post('/api/login', {
    data: { email: 'student@darb.test', password: 'Student123' },
  });
  const { token } = await login.json();

  const res = await request.post('/api/courses', {
    headers: { Authorization: 'Bearer ' + token },
    data: { title: 'دورة مخترقة', descr: '', lessons: [{ title: 'درس', body: 'x' }], quiz: [] },
  });

  expect(res.status()).toBe(403);
  const body = await res.json();
  expect(body.error).toBe('غير مصرّح لك بهذا الإجراء');
});

test('الخادم يرفض الطلبات بدون تسجيل دخول', async ({ request }) => {
  const res = await request.get('/api/courses');

  expect(res.status()).toBe(401);
  const body = await res.json();
  expect(body.error).toBe('سجّل الدخول أولًا');
});

test('الخادم لا يرسل محتوى الدروس لطالب غير مسجّل', async ({ request }) => {
  const login = await request.post('/api/login', {
    data: { email: 'student@darb.test', password: 'Student123' },
  });
  const { token } = await login.json();

  const res = await request.get('/api/courses/1', {
    headers: { Authorization: 'Bearer ' + token },
  });
  const course = await res.json();

  expect(res.status()).toBe(200);
  expect(course.enrolled).toBe(false);
  expect(course.lessons.length).toBe(3);
  for (const lesson of course.lessons) {
    expect(lesson.body).toBeUndefined();
  }
  expect(course.quiz).toEqual([]);
});

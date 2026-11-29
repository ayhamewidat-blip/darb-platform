const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/test/reset');
  await page.goto('/');
});

test('طالب يسجّل الدخول بنجاح', async ({ page }) => {
  await page.getByTestId('login-email').fill('student@darb.test');
  await page.getByTestId('login-password').fill('Student123');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('user-name')).toHaveText('سارة الطالبة');
});

test('كلمة مرور خاطئة تظهر رسالة خطأ', async ({ page }) => {
  await page.getByTestId('login-email').fill('student@darb.test');
  await page.getByTestId('login-password').fill('WrongPass1');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('login-error')).toHaveText('البريد أو كلمة المرور غير صحيحة.');
  await expect(page.getByTestId('login-card')).toBeVisible();
});
test('معلّم يسجّل الدخول ويصل لصفحة الإدارة', async ({ page }) => {
  await page.getByTestId('login-email').fill('teacher@darb.test');
  await page.getByTestId('login-password').fill('Teacher123');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('new-course-btn')).toBeVisible();
  await expect(page.getByTestId('nav-mine')).toHaveCount(0);
});
test('تسجيل الخروج يرجّع لصفحة الدخول', async ({ page }) => {
  await page.getByTestId('login-email').fill('student@darb.test');
  await page.getByTestId('login-password').fill('Student123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('user-name')).toBeVisible();

  await page.getByTestId('logout-btn').click();

  await expect(page.getByTestId('login-card')).toBeVisible();
  await expect(page.getByTestId('user-name')).toHaveCount(0);
});

// Negative Scenario

test('بريد غير مسجّل يظهر نفس رسالة الخطأ', async ({ page }) => {
  await page.getByTestId('login-email').fill('nobody@darb.test');
  await page.getByTestId('login-password').fill('Student123');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('login-error')).toHaveText('البريد أو كلمة المرور غير صحيحة.');
  await expect(page.getByTestId('user-name')).toHaveCount(0);
});
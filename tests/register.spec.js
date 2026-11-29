const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/test/reset');
  await page.goto('/');
});

test('إنشاء حساب جديد بنجاح', async ({ page }) => {
  await page.getByTestId('switch-mode').click();

  await page.getByTestId('reg-name').fill('علي أحمد');
  await page.getByTestId('reg-email').fill('ali@darb.test');
  await page.getByTestId('reg-password').fill('Pass1234');
  await page.getByTestId('reg-submit').click();

  await expect(page.getByTestId('user-name')).toHaveText('علي أحمد');
});
test('كلمة مرور ضعيفة تُرفض مع رسالة خطأ', async ({ page }) => {
  await page.getByTestId('switch-mode').click();

  await page.getByTestId('reg-name').fill('علي أحمد');
  await page.getByTestId('reg-email').fill('ali@darb.test');
  await page.getByTestId('reg-password').fill('abc');
  await page.getByTestId('reg-submit').click();

  await expect(page.getByTestId('reg-error')).toHaveText('كلمة المرور يجب أن تكون ٨ أحرف على الأقل وتحتوي حرفًا ورقمًا.');
  await expect(page.getByTestId('user-name')).toHaveCount(0);
});

test('بريد مسجّل مسبقًا يُرفض مع رسالة خطأ', async ({ page }) => {
  await page.getByTestId('switch-mode').click();

  await page.getByTestId('reg-name').fill('اسم آخر');
  await page.getByTestId('reg-email').fill('student@darb.test');
  await page.getByTestId('reg-password').fill('Pass1234');
  await page.getByTestId('reg-submit').click();

  await expect(page.getByTestId('reg-error')).toHaveText('هذا البريد مسجّل مسبقًا.');
  await expect(page.getByTestId('register-card')).toBeVisible();
});
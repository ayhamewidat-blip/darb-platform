const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/test/reset');
  await page.goto('/');
  await page.getByTestId('login-email').fill('teacher@darb.test');
  await page.getByTestId('login-password').fill('Teacher123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('new-course-btn')).toBeVisible();
});

test('المعلّم ينشئ دورة جديدة', async ({ page }) => {
  await page.getByTestId('new-course-btn').click();

  await page.getByTestId('new-title').fill('أساسيات الجبر');
  await page.getByTestId('new-desc').fill('مقدمة في المعادلات والمتغيرات.');
  await page.getByTestId('new-lessons').fill('المتغيرات | المتغير رمز لقيمة مجهولة.\nالمعادلات | المعادلة تساوي بين طرفين.');
  await page.getByTestId('add-course').click();

  await expect(page.getByTestId('teacher-table')).toContainText('أساسيات الجبر');
});

test('حفظ دورة بدون عنوان يُرفض', async ({ page }) => {
  await page.getByTestId('new-course-btn').click();

  await page.getByTestId('new-lessons').fill('درس أول | محتوى الدرس.');
  await page.getByTestId('add-course').click();

  await expect(page.getByTestId('course-error')).toHaveText('أدخل عنوان الدورة ودرسًا واحدًا على الأقل.');
  await expect(page.getByTestId('new-title')).toBeVisible();
});

test('المعلّم يعدّل عنوان دورة موجودة', async ({ page }) => {
  await page.getByTestId('edit-1').click();

  await expect(page.getByTestId('new-title')).toHaveValue('أساسيات الرياضيات');
  await page.getByTestId('new-title').fill('الرياضيات للمبتدئين');
  await page.getByTestId('add-course').click();

  await expect(page.getByTestId('row-1')).toContainText('الرياضيات للمبتدئين');
  await expect(page.getByTestId('row-1')).not.toContainText('أساسيات الرياضيات');
});

test('المعلّم يحذف دورة', async ({ page }) => {
  await page.getByTestId('edit-2').click();

  page.once('dialog', dialog => dialog.accept());
  await page.getByTestId('delete-course').click();

  await expect(page.getByTestId('row-2')).toHaveCount(0);
  await expect(page.getByTestId('row-1')).toBeVisible();
});

test('رفض نافذة التأكيد يلغي حذف الدورة', async ({ page }) => {
  await page.getByTestId('edit-2').click();

  page.once('dialog', dialog => dialog.dismiss());
  await page.getByTestId('delete-course').click();

  await expect(page.getByTestId('delete-course')).toBeVisible();

  await page.getByTestId('back-btn').click();
  await expect(page.getByTestId('row-2')).toBeVisible();
});

test('المعلّم يرى الطلاب المسجّلين في دورته', async ({ page, request }) => {
  const login = await request.post('/api/login', {
    data: { email: 'student@darb.test', password: 'Student123' },
  });
  const { token } = await login.json();
  await request.post('/api/courses/1/enroll', {
    headers: { Authorization: 'Bearer ' + token },
  });

  await page.getByTestId('edit-1').click();

  await expect(page.getByTestId('students-table')).toContainText('سارة الطالبة');
  await expect(page.getByTestId('students-table')).toContainText('student@darb.test');
  await expect(page.getByTestId('no-students')).toHaveCount(0);
});
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/test/reset');
  await page.goto('/');
  await page.getByTestId('login-email').fill('student@darb.test');
  await page.getByTestId('login-password').fill('Student123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('course-list')).toBeVisible();
});

test('الطالب يسجّل في دورة', async ({ page }) => {
  await page.getByTestId('enroll-1').click();

  await expect(page.getByTestId('enrolled-1')).toHaveText('مسجّل');
  await expect(page.getByTestId('enroll-1')).toHaveCount(0);
});

test('إنهاء درس يحدّث نسبة التقدّم', async ({ page }) => {
  await page.getByTestId('enroll-1').click();
  await page.getByTestId('open-1').click();

  await page.getByTestId('complete-lesson-0').click();

  await expect(page.getByTestId('progress-text')).toContainText('33٪');
  await expect(page.getByTestId('complete-lesson-0')).toHaveCount(0);
});

test('الطالب يحل الاختبار ويحصل على 100٪', async ({ page }) => {
  await page.getByTestId('enroll-1').click();
  await page.getByTestId('open-1').click();

  await page.getByTestId('q0-o0').check();
  await page.getByTestId('q1-o1').check();
  await page.getByTestId('submit-quiz').click();

  await expect(page.getByTestId('quiz-result')).toContainText('100٪');
});

test('إرسال الاختبار بإجابات ناقصة يُرفض', async ({ page }) => {
  await page.getByTestId('enroll-1').click();
  await page.getByTestId('open-1').click();

  await page.getByTestId('q0-o0').check();
  await page.getByTestId('submit-quiz').click();

  await expect(page.getByTestId('quiz-error')).toHaveText('أجب عن كل الأسئلة قبل الإرسال.');
  await expect(page.getByTestId('quiz-result')).toBeEmpty();
});

test('الشهادة تظهر بعد إنهاء الدروس واجتياز الاختبار', async ({ page }) => {
  await page.getByTestId('enroll-1').click();
  await page.getByTestId('open-1').click();

  await page.getByTestId('complete-lesson-0').click();
  await page.getByTestId('complete-lesson-1').click();
  await page.getByTestId('complete-lesson-2').click();
  await expect(page.getByTestId('progress-text')).toContainText('100٪');
  await expect(page.getByTestId('certificate')).toHaveCount(0);

  await page.getByTestId('q0-o0').check();
  await page.getByTestId('q1-o1').check();
  await page.getByTestId('submit-quiz').click();

  await expect(page.getByTestId('certificate')).toBeVisible();
  await expect(page.getByTestId('certificate')).toContainText('سارة الطالبة');
});
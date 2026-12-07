import { expect, test } from '@playwright/test';
import { OWNER, signInWithPassword } from './helpers';

test('admin pages need a session', async ({ page }) => {
  await page.goto('/admin/orders');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test('the auth API refuses public sign-up', async ({ request }) => {
  const res = await request.post('/api/auth/sign-up/email', {
    data: { email: 'intruder@example.com', password: 'intruder-password-1', name: 'X' },
    headers: { origin: 'http://localhost:3100' },
  });
  expect(res.status()).toBeGreaterThanOrEqual(400);
});

test('wrong password is refused', async ({ page }) => {
  await signInWithPassword(page, OWNER.email, 'not-the-password');
  await expect(page.getByText('Wrong email or password')).toBeVisible();
});

test('owner signs in with just email and password, no code step', async ({ page }) => {
  await signInWithPassword(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: /^Hi, / })).toBeVisible();
});

import { expect, test, type Page } from '@playwright/test';
import { OWNER_STATE, placeStorefrontOrder, randomPhone } from './helpers';

async function setDeliveryFee(page: Page, usd: string) {
  await page.goto('/admin/settings');
  await page.getByLabel('Delivery fee (USD)').fill(usd);
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved')).toBeVisible();
}

test('delivery is free for everyone: a glowing badge that cannot be tapped, and no pop-up', async ({ page }) => {
  await page.goto('/en');
  const badge = page.getByTestId('free-delivery-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('Free delivery', { ignoreCase: true });
  // Nothing to tap or fill in any more.
  await expect(page.getByRole('button', { name: /free delivery/i })).toHaveCount(0);
  expect(await badge.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  // The old form opened by itself after 5 seconds.
  await page.waitForTimeout(6000);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'ADD TO CART' }).first().click();
  await expect(page.getByRole('dialog').getByTestId('cart-delivery')).toHaveText('FREE');
});

test('a delivery fee set in Settings shows in the cart and hides the badge', async ({ browser }) => {
  const admin = await browser.newContext({ storageState: OWNER_STATE });
  const adminPage = await admin.newPage();
  await setDeliveryFee(adminPage, '3');
  try {
    const shopper = await (await browser.newContext()).newPage();
    await shopper.goto('/en');
    await shopper.getByRole('button', { name: 'ADD TO CART' }).first().click();
    await expect(shopper.getByRole('dialog').getByTestId('cart-delivery')).toHaveText('$3');
    await expect(shopper.getByTestId('free-delivery-badge')).toHaveCount(0);
  } finally {
    await setDeliveryFee(adminPage, '0');
    await admin.close();
  }
});

test('checkout answers appear on the order and in Subscribers', async ({ browser }) => {
  const name = `Rana ${Date.now() % 100000}`;
  const shopper = await (await browser.newContext()).newPage();
  const number = await placeStorefrontOrder(shopper, name, randomPhone(), { pests: ['Ants', 'Cockroaches'], whatsapp: true });

  const admin = await browser.newContext({ storageState: OWNER_STATE });
  const adminPage = await admin.newPage();
  try {
    await adminPage.goto('/admin');
    await expect(adminPage.getByTestId('home-signups')).toContainText(name);

    await adminPage.goto('/admin/subscribers');
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Subscribers' })).toBeVisible();
    const row = adminPage.getByTestId('subscriber-row').filter({ hasText: name }).first();
    await expect(row).toContainText('WhatsApp OK');
    await expect(row).toContainText('Pests: Cockroaches, Ants');

    await adminPage.goto('/admin/orders');
    await adminPage.getByTestId('order-row').filter({ hasText: `#${number}` }).getByRole('link').first().click();
    const answers = adminPage.getByTestId('order-answers');
    await expect(answers).toContainText('Cockroaches, Ants');
    await expect(answers).toContainText('WhatsApp offers: Yes');
  } finally {
    await admin.close();
  }
});

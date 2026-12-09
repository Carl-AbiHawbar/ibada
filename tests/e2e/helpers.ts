import { expect, type Page } from '@playwright/test';

export const OWNER = { email: 'owner@ibada.test', password: 'e2e-owner-password-123' };
export const OWNER_STATE = '.data/e2e-owner.json';

export async function signInWithPassword(page: Page, email: string, password: string) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** A random Lebanese mobile number, so runs sharing a database never collide. */
export function randomPhone(prefix = '71'): string {
  return `${prefix} ${String(Math.floor(100000 + Math.random() * 899999))}`;
}

/** Tick checkout's pest choices (at least one is required) and, optionally, the WhatsApp offers box. */
export async function answerPestQuestion(page: Page, pests: string[] = ['General protection'], whatsapp = false) {
  for (const pest of pests) await page.getByTestId('pest-choices').getByText(pest, { exact: true }).click();
  if (whatsapp) await page.getByLabel(/offers on WhatsApp/).check();
}

/** Place a real order for the default pack (Single Room) through the storefront; returns the order number. */
export async function placeStorefrontOrder(
  page: Page,
  name: string,
  phone: string,
  answers: { pests?: string[]; whatsapp?: boolean } = {},
): Promise<string> {
  await page.goto('/en');
  await page.getByRole('button', { name: 'ADD TO CART' }).first().click();
  await page.getByRole('dialog').getByRole('link', { name: 'Checkout' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Phone').fill(phone);
  await page.getByLabel('Governorate').selectOption('beirut');
  await page.getByLabel('District').selectOption('beirut');
  await page.getByLabel('Town / city').fill('Hamra');
  await page.getByLabel('Address details').fill('Bliss st, Bldg 7, 4th floor');
  await page.getByLabel('Nearby landmark (optional)').fill('Opposite the bakery');
  await answerPestQuestion(page, answers.pests, answers.whatsapp);
  await page.getByRole('button', { name: 'PLACE ORDER' }).click();
  await expect(page).toHaveURL(/\/en\/order\/\d+$/, { timeout: 20_000 });
  return page.url().split('/').pop()!;
}

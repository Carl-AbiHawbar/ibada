import { mkdirSync } from 'node:fs';
import { expect, test as setup } from '@playwright/test';
import { OWNER, OWNER_STATE, signInWithPassword } from './helpers';

// Signs the owner in once per run and saves the session for the admin specs.
setup('owner signs in with email and password', async ({ page }) => {
  mkdirSync('.data', { recursive: true });
  await signInWithPassword(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: /^Hi, / })).toBeVisible();
  await page.context().storageState({ path: OWNER_STATE });
});

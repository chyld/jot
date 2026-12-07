// Table outer border size and colour: defaults to 1 px Jet, customizable 1-10 px across
// the 10 Vivid palette colours, persists across reloads, and keeps inner cell lines grey.
import { expect, test } from '@playwright/test';
import { body, login, newNote, openMenu, waitSaved } from './helpers';

test('customize table outer border size and colour', async ({ page }) => {
  await login(page, 'alice');
  await newNote(page, 'Table border');

  // Insert a 3x3 table.
  const insert = await openMenu(page, 'Insert');
  await insert.getByRole('menuitem', { name: 'Table' }).click();

  const table = body(page).locator('table').first();
  const bar = page.getByRole('toolbar', { name: 'Table' });
  await expect(bar).toBeVisible();

  // Default outer border is 1 px Jet (#292929) on all four sides, while inner grid stays #d5d9df.
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    await expect(table).toHaveCSS(`border-${side}-width`, '1px');
    await expect(table).toHaveCSS(`border-${side}-style`, 'solid');
    await expect(table).toHaveCSS(`border-${side}-color`, 'rgb(41, 41, 41)');
  }
  const topLeftCell = table.locator('tr').first().locator('th, td').first();
  await expect(topLeftCell).toHaveCSS('border-right-width', '1px');
  await expect(topLeftCell).toHaveCSS('border-right-color', 'rgb(213, 217, 223)');
  await expect(topLeftCell).toHaveCSS('border-bottom-width', '1px');
  await expect(topLeftCell).toHaveCSS('border-bottom-color', 'rgb(213, 217, 223)');
  // Bottom-right cell has no extra right/bottom inner border against the outer frame.
  const bottomRightCell = table.locator('tr').last().locator('th, td').last();
  await expect(bottomRightCell).toHaveCSS('border-right-width', '0px');
  await expect(bottomRightCell).toHaveCSS('border-bottom-width', '0px');

  // Change border size to 6 px and colour to Crimson (#F9103F).
  await bar.getByRole('combobox', { name: 'Border size' }).selectOption('6');
  await bar.getByRole('button', { name: 'Border colour Crimson' }).click();
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    await expect(table).toHaveCSS(`border-${side}-width`, '6px');
    await expect(table).toHaveCSS(`border-${side}-color`, 'rgb(249, 16, 63)');
  }
  // Inner grid line stays unchanged.
  await expect(topLeftCell).toHaveCSS('border-right-width', '1px');
  await expect(topLeftCell).toHaveCSS('border-right-color', 'rgb(213, 217, 223)');

  await waitSaved(page);

  // Persists across reload.
  await page.reload();
  const again = body(page).locator('table').first();
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    await expect(again).toHaveCSS(`border-${side}-width`, '6px');
    await expect(again).toHaveCSS(`border-${side}-style`, 'solid');
    await expect(again).toHaveCSS(`border-${side}-color`, 'rgb(249, 16, 63)');
  }

  // Clicking back into the table reflects the saved controls and accepts 10 px.
  await again.locator('th, td').first().click();
  await expect(bar.getByRole('combobox', { name: 'Border size' })).toHaveValue('6');
  await expect(bar.getByRole('button', { name: 'Border colour Crimson' })).toHaveAttribute('aria-pressed', 'true');
  await bar.getByRole('combobox', { name: 'Border size' }).selectOption('10');
  await expect(again).toHaveCSS('border-top-width', '10px');
  await expect(again).toHaveCSS('border-bottom-width', '10px');
});

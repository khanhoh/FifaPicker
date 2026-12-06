import { expect, test, type Locator, type Page } from '@playwright/test';

async function dragAndDropHtml5(page: Page, source: Locator, target: Locator) {
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await source.dispatchEvent('dragstart', { dataTransfer });
  await target.dispatchEvent('dragenter', { dataTransfer });
  await target.dispatchEvent('dragover', { dataTransfer });
  await target.dispatchEvent('drop', { dataTransfer });
  if ((await source.count()) > 0) {
    await source.dispatchEvent('dragend', { dataTransfer });
  }
}

test.describe('FC Online Draft Picker Browser E2E', () => {
  test('referee creates room, adds bots, captain joins, draft runs, and captain reload resumes session', async ({ browser }) => {
    const refereeContext = await browser.newContext();
    const captainContext = await browser.newContext();
    const refereePage = await refereeContext.newPage();
    const captainPage = await captainContext.newPage();

    try {
      await refereePage.goto('/');
      await expect(refereePage.getByText('FC Online Draft')).toBeVisible();
      await refereePage.getByPlaceholder('Ví dụ: Trọng tài Minh').fill('Trọng tài E2E');
      await refereePage.getByRole('button', { name: /TẠO ROOM MỚI/i }).click();

      await expect(refereePage.getByText('Draft Lobby')).toBeVisible();
      const roomCodeText = (await refereePage.locator('.font-digital').first().innerText()).trim();
      expect(roomCodeText).toMatch(/^[A-Z2-9]{6}$/);

      // Human captain joins the room in a second browser context
      await captainPage.goto('/');
      await captainPage.getByRole('button', { name: /JOIN ROOM/i }).click();
      await captainPage.getByPlaceholder('ABC123').fill(roomCodeText);
      await captainPage.getByPlaceholder('Tên Captain').fill('E2E Captain');
      await captainPage.getByRole('button', { name: /THAM GIA ROOM/i }).click();

      await expect(captainPage.getByText('Draft Lobby')).toBeVisible();
      await expect(captainPage.getByText('BẠN')).toBeVisible();

      // Referee fills the remaining 3 slots with bots and starts draft
      await refereePage.getByRole('button', { name: /THÊM BOT/i }).click();
      await expect(refereePage.getByText('BOT', { exact: true })).toHaveCount(3);

      const startDraftBtn = refereePage.getByRole('button', { name: /BẮT ĐẦU DRAFT/i });
      await expect(startDraftBtn).toBeEnabled();
      await startDraftBtn.click();

      await expect(refereePage.getByText('XÁC NHẬN BẮT ĐẦU')).toBeVisible();
      await expect(captainPage.getByText('ĐANG CHỜ TRỌNG TÀI')).toBeVisible();
      await refereePage.getByRole('button', { name: /BẮT ĐẦU ĐẾM NGƯỢC/i }).click();

      // Live draft view appears on captain tab; reload mid-draft and verify automatic session resume
      const pickerTabBtn = captainPage.getByRole('button', { name: 'Chọn Thẻ' });
      await expect(pickerTabBtn).toBeVisible();
      await captainPage.reload();
      await expect(pickerTabBtn).toBeVisible();

      // Wait for bots ahead of captain to finish their turns, then pick an unpicked player
      await expect(captainPage.getByText('YOUR TURN!')).toBeVisible({ timeout: 15_000 });
      await pickerTabBtn.click();
      await expect(captainPage.getByText(/SEARCHED PLAYER LIST/i)).toBeVisible();

      const availableRow = captainPage.locator('tbody tr').filter({ hasNotText: 'ĐÃ CHỌN:' }).first();
      await expect(availableRow).toBeVisible({ timeout: 10_000 });
      await availableRow.click();

      const pickButton = captainPage.getByRole('button', { name: 'PICK', exact: true });
      await expect(pickButton).toBeEnabled({ timeout: 10_000 });
      await pickButton.click();

      await expect(captainPage.getByText(/PICKED PLAYER LIST \(1 players\)/i)).toBeVisible();
    } finally {
      await refereeContext.close();
      await captainContext.close();
    }
  });

  test('HTML5 drag-and-drop places players on pitch, swaps slots, and guards GK slot', async ({ page }) => {
    await page.goto('/smoke?view=lineup&role=team&team=1');
    await expect(page.getByText('Cầu thủ còn lại')).toBeVisible();

    const rosterAside = page.locator('aside');
    await rosterAside.getByTitle('Xóa đội hình').click();
    await expect(page.getByText('0/11')).toBeVisible();

    // Drag GK from roster onto GK slot
    const gkRow = rosterAside.locator('button[draggable="true"]', { hasText: 'L. Yashin' });
    const gkSlot = page.locator('section [role="button"]').filter({ hasText: /^GK$/ }).first();
    await dragAndDropHtml5(page, gkRow, gkSlot);
    await expect(page.getByText('1/11')).toBeVisible();

    // Drag outfield player onto ST slot
    const stRow = rosterAside.locator('button[draggable="true"]', { hasText: 'K. Mbappé' });
    const stSlot = page.locator('section [role="button"]').filter({ hasText: /^ST$/ }).first();
    await dragAndDropHtml5(page, stRow, stSlot);
    await expect(page.getByText('2/11')).toBeVisible();

    // Verify dragging an outfield player onto GK is rejected (count stays 2/11, CAM remains empty, GK keeps L. Yashin)
    const camSlot = page.locator('section [role="button"]').filter({ hasText: /^CAM$/ }).first();
    const pitchGkCard = page.locator('section [role="button"][draggable="true"]').filter({ hasText: 'L. Yashin' });
    const pitchStCard = page.locator('section [role="button"][draggable="true"]').filter({ hasText: 'K. Mbappé' });
    await dragAndDropHtml5(page, pitchStCard, pitchGkCard);
    await expect(camSlot).toBeVisible();
    await expect(pitchGkCard).toBeVisible();
    await expect(page.getByText('2/11')).toBeVisible();

    // Move outfield card (ST) into empty CAM slot via drag-and-drop -> ST slot becomes empty again
    await dragAndDropHtml5(page, pitchStCard, camSlot);
    await expect(page.locator('section [role="button"]').filter({ hasText: /^ST$/ }).first()).toBeVisible();
    await expect(page.getByText('2/11')).toBeVisible();
  });
});

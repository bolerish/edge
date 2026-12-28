import { test, expect, type Page } from '@playwright/test';

test.skip(Boolean(process.env.EDGE_TEST_DEV), 'Only the build subsets the fonts.');

for (const { locale, family, script, language, search, term } of [
  {
    locale: 'ko',
    family: 'LINE Seed KR',
    script: /\p{Script=Hangul}/gu,
    language: '언어 선택',
    search: '문서 검색',
    term: '설치',
  },
  {
    locale: 'ja',
    family: 'LINE Seed JP',
    script: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu,
    language: '言語',
    search: 'ドキュメントを検索',
    term: 'インストール',
  },
]) {
  test(`${locale}: small font subsets cover static text, menus and search`, async ({
    page,
    request,
  }) => {
    // `optional` can keep a system font for the whole visit and hide a missing glyph.
    await page.route(`**/${locale}/**`, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({
        response,
        body: body.replaceAll('font-display:optional', 'font-display:block'),
      });
    });
    await page.goto(`/${locale}/docs/installation/`);
    const urls = await page
      .locator(`link[rel="preload"][href*="line-seed-${locale === 'ko' ? 'kr' : 'jp'}"]`)
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      const bytes = (await (await request.get(url)).body()).length;
      expect(bytes).toBeGreaterThan(10_000);
      expect(bytes).toBeLessThan(200_000);
    }
    // SIL OFL 1.1 requires the copyright notice and licence with each copy.
    expect(await (await request.get('/fonts/LICENSE.txt')).text()).toContain(
      'subsets of LINE Seed KR',
    );
    expect(await fontsFor(page, locale, family, script)).toEqual([]);

    await page.getByRole('button', { name: language, exact: true }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    expect(await fontsFor(page, locale, family, script)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: search, exact: true }).click();
    await page.getByRole('dialog').getByRole('textbox').fill(term);
    await expect(page.locator('.search-results a').first()).toBeVisible();
    expect(await fontsFor(page, locale, family, script)).toEqual([]);
  });
}

/** Returns the system fonts that draw the locale's characters now on the page. */
async function fontsFor(page: Page, locale: string, family: string, script: RegExp) {
  const characters = await page.evaluate(
    async ({ locale, family, source }) => {
      document.querySelector('#font-probe')?.remove();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let text = '';
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement?.closest('[lang]')?.getAttribute('lang') === locale)
          text += node.textContent;
      }
      const characters = [...new Set(text.match(new RegExp(source, 'gu')))].join('');
      const probe = document.createElement('p');
      probe.id = 'font-probe';
      probe.style.fontFamily = `'${family}'`;
      probe.textContent = characters;
      document.documentElement.append(probe);
      await document.fonts.load(`16px '${family}'`, characters);
      probe.getBoundingClientRect();
      return characters;
    },
    { locale, family, source: script.source },
  );
  expect(characters.length).toBeGreaterThan(20);

  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '#font-probe',
  });
  const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
  await session.detach();
  expect(fonts.length).toBeGreaterThan(0);
  return fonts.filter((font) => !font.isCustomFont);
}

import { expect, test } from '@playwright/test';

const weather = {
  temperature: 24, feelsLike: 23, humidity: 52, windSpeed: 8, uvIndex: 3, aqi: null,
  condition: { code: 'PartlyCloudy', description: 'Partly cloudy' }, isDay: 1,
};
const result = {
  summary: 'A mild day.', clothing: 'Wear a T-shirt and jeans. Carry sunglasses. Leave your raincoat at home.',
  activity: 'Try walking in the morning. Avoid cycling. Apply sunscreen. Visit a museum indoors.',
};

test('recommendations preserve qualifications, selection and successful results through retries', async ({ page }) => {
  let posts = 0;
  const consoleErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/AiSummary')) {
      posts++;
      if (posts === 2) {
        await gate;
        return route.fulfill({ status: 400, json: { error: { code: 'INCOMPLETE_AI_RESPONSE' } } });
      }
      return route.fulfill({ json: posts === 1 ? result : { summary: 'Updated forecast.', activity: '', clothing: 'Pack an umbrella.' } });
    }
    return route.fulfill({ json: { data: path.endsWith('/current') ? weather : { days: [] } } });
  });
  await page.goto('/ai-summary');
  await expect(page.getByRole('tab', { name: 'Clothing Suggestion' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('European AQI', { exact: true })).toHaveCount(0);
  await expect(page.getByText('No forecast available.')).toBeVisible();
  await page.getByRole('button', { name: 'Generate Insight' }).click();
  const panel = page.getByRole('tabpanel');
  await expect(panel.getByText('T-shirt', { exact: true })).toBeVisible();
  await expect(panel.getByText('raincoat', { exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Clothing Suggestion' }).focus();
  await page.keyboard.press('ArrowRight');
  const activity = page.getByRole('tab', { name: 'Activity Suggestion' });
  await expect(activity).toHaveAttribute('aria-selected', 'true');
  for (const name of ['Recommended Activities', 'Best time', 'Weather precautions', 'Indoor alternative']) {
    await expect(panel.getByRole('heading', { name })).toBeVisible();
  }
  await expect(panel.getByText('Cycling', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Regenerate Insight' }).click();
  await expect(page.getByRole('button', { name: 'Generating…' })).toBeDisabled();
  await expect(page.getByText('A mild day.')).toBeVisible();
  release();
  await expect(page.getByRole('alert').filter({ hasText: 'previous insight' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'previous insight' })).toContainText('incomplete insight');
  expect(consoleErrors.filter(message => message.includes('API Error:'))).toEqual([]);
  await page.getByRole('button', { name: 'Retry insight' }).click();
  await expect(page.getByText('Updated forecast.')).toBeVisible();
  await expect(activity).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByText('No recommendation returned')).toBeVisible();
  await page.getByRole('tab', { name: 'Clothing Suggestion' }).click();
  await expect(panel.getByText('umbrella', { exact: true })).toBeVisible();
  expect(posts).toBe(3);
});

test('storm conditions keep indoor advice visible and leave outdoor prose available for inspection', async ({ page }) => {
  await page.route('**/api/v1/**', route => {
    const url = route.request().url();
    const payload = url.endsWith('/AiSummary')
      ? { summary: 'Thunderstorms today.', clothing: 'Pack a raincoat.', activity: 'Consider cycling outdoors. Read indoors.' }
      : { data: url.includes('/current') ? { ...weather, condition: { code: 'Thunderstorm', description: 'Thunderstorm' } } : { days: [] } };
    return route.fulfill({ json: payload });
  });
  await page.goto('/ai-summary');
  await page.getByRole('button', { name: 'Generate Insight' }).click();
  await page.getByRole('tab', { name: 'Activity Suggestion' }).click();
  const panel = page.getByRole('tabpanel');
  await expect(panel.getByText('Reading', { exact: true })).toBeVisible();
  await expect(panel.getByText('Cycling', { exact: true })).toHaveCount(0);
  await panel.getByText('Read the AI suggestion').click();
  await expect(panel.getByText('Consider cycling outdoors. Read indoors.')).toBeVisible();
});

const shimla = [
  ["Dress in layers, including a light jacket or sweater, as it's cool. Consider sunglasses and a hat due to the clear skies and moderate UV index.", "hat"],
  ["Given the cool temperature, it's advisable to wear a light jacket or a sweater. Layers would be comfortable, especially if the temperature fluctuates throughout the day. Don't forget sunglasses due to the clear sky and moderate UV.", "sunglasses"],
  ["Given the mild temperature, a light jacket or sweater would be comfortable. Long sleeves and sunglasses are recommended due to the clear sky and moderate UV index.", "long sleeves"],
];
test('Shimla regeneration preserves alternative layers and a stable tips section', async ({ page }) => {
  let posts = 0;
  await page.route('**/api/v1/**', route => route.fulfill({ json: route.request().url().endsWith('/AiSummary')
    ? { ...result, clothing: shimla[posts++][0] } : { data: weather } }));
  await page.goto('/ai-summary');
  for (const [index, [, item]] of shimla.entries()) {
    await page.getByRole('button', { name: index ? 'Regenerate Insight' : 'Generate Insight' }).click();
    const panel = page.getByRole('tabpanel');
    await expect(panel.locator('li strong').filter({ hasText: /jacket or (a )?sweater/i })).toHaveCount(1);
    await expect(panel.locator('li strong').filter({ hasText: item })).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Pro Tips' })).toBeVisible();
  }
});

test('structured advice shows head-to-toe coverage, garment reasons and specific activity details', async ({ page }) => {
  const outfit = [
    { category: 'footwear', name: 'Walking shoes', reason: 'A grippy sole helps on wet paths.' },
    { category: 'lower', name: 'Quick-dry trousers', reason: 'The fabric dries between showers.' },
    { category: 'upper', name: 'Breathable tunic', reason: 'Ventilation helps with humidity.' },
  ];
  await page.route('**/api/v1/**', route => route.fulfill({ json: route.request().url().endsWith('/AiSummary')
    ? { ...result, details: { outfit, clothingTips: ['Pack a dry layer.'], activities: [
      { name: 'Gallery visit', reason: 'The exhibits are sheltered from showers.', setting: 'indoor' },
    ] } } : { data: weather } }));
  await page.goto('/ai-summary');
  await page.getByRole('button', { name: 'Generate Insight' }).click();
  const panel = page.getByRole('tabpanel');
  await expect(panel.locator('li strong')).toHaveText(['Breathable tunic', 'Quick-dry trousers', 'Walking shoes']);
  for (const item of outfit) await expect(panel.getByText(item.reason)).toBeVisible();
  await expect(panel.getByText('Pack a dry layer.')).toBeVisible();
  await page.getByRole('tab', { name: 'Activity Suggestion' }).click();
  await expect(panel.getByText('Gallery visit')).toBeVisible();
  await expect(panel.getByText('The exhibits are sheltered from showers.')).toBeVisible();
});

for (const mode of ['light', 'dark', 'system'] as const) {
  test(`analyst layout and forecast with ${mode} preference`, async ({ page, isMobile }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.addInitScript(mode => localStorage.setItem('theme', mode), mode);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const days = Array.from({ length: 3 }, (_, index) => ({
      date: new Date(Date.parse(today) + index * 86400000).toISOString().slice(0, 10),
      maxTemperature: 27, minTemperature: 19, condition: weather.condition,
    }));
    await page.route('**/api/v1/**', route => route.fulfill({ json: route.request().url().endsWith('/AiSummary')
      ? result : { data: route.request().url().includes('/current') ? weather : { days, timezone: 'Asia/Kolkata' } } }));
    await page.goto('/ai-summary');
    await page.getByRole('button', { name: 'Generate Insight' }).click();
    await expect(page.getByText('A mild day.')).toBeVisible();
    await expect(page.getByText('Today', { exact: true })).toBeVisible();
    await expect(page.getByText('Tomorrow', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveClass(mode === 'light' ? /light/ : /dark/);
    if (mode === 'system') {
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(page.locator('html')).toHaveClass(/light/);
    }
    for (const width of isMobile ? [360] : [1280, 820]) {
      await page.setViewportSize({ width, height: 900 });
      const banner = await page.getByRole('region', { name: 'Current weather' }).boundingBox();
      const tabs = await page.getByRole('tabpanel').boundingBox();
      const aside = await page.getByRole('complementary', { name: 'Weather context' }).boundingBox();
      expect(banner && tabs && aside).toBeTruthy();
      if (width === 1280) expect(aside!.x).toBeGreaterThan(banner!.x + banner!.width - 1);
      else expect(aside!.y).toBeGreaterThan(tabs!.y + tabs!.height - 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
}

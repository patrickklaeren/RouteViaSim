import { test, expect } from '@playwright/test'
test('browse, filter, swap and reset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('5,411 routes')
  await expect(page.locator('.leaflet-tile').first()).toBeVisible()
  await page.getByRole('button', { name: 'Aircraft All aircraft' }).click()
  await page.getByRole('option', { name: /Airbus A350-1000/ }).click()
  await expect(page.locator('h1')).toHaveText('31 routes')
  await page.getByRole('button', { name: 'Airline All airlines' }).click()
  await page.getByPlaceholder('Search airline').fill('BAW')
  await page.getByRole('option', { name: 'British Airways BAW' }).click()
  await expect(page.locator('h1')).toHaveText('8 routes')
  await page.getByRole('button', { name: 'Departure Any airport' }).click()
  await page.getByPlaceholder('Search departure').fill('LHR')
  await page.getByPlaceholder('Search departure').press('Enter')
  await expect(page.locator('h1')).toHaveText('4 routes')
  await page.getByRole('button', { name: 'Swap airports' }).click()
  await expect(page.locator('.selected .journey b').last()).toHaveText('EGLL')
  await page.getByRole('button', { name: 'Duration Any duration' }).click()
  await page.getByRole('option', { name: 'Under 1 hour' }).click()
  await expect(page.locator('h1')).toHaveText('0 routes')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.locator('h1')).toHaveText('5,411 routes')
  expect(errors).toEqual([])
})
test('saved flights persist, random selection opens details', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Save BAW700W', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: /Saved/ }).click()
  await expect(page.locator('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Unsave BAW700W' }).click()
  await expect(page.getByText('No saved routes yet')).toBeVisible()
  await page.getByRole('button', { name: 'Explore routes' }).click()
  await page.getByRole('button', { name: 'Random route' }).click()
  await expect(page.locator('.selected .carrier small')).not.toContainText('BAW700W')
  await page.getByText('Route details').click()
  await expect(page.getByText('Example observation · UTC')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
})

test('find the new variants by name or ICAO and dispatch the matching example', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  for (const [query, label, total, call, flight, profile, period] of [
    ['A320N', 'A320neo', 610, 'DLH1U', 'LH907', 'A20N', 'December 2019'],
    ['A330-300GE', 'A330-300 GE', 144, 'EIN105', 'EI105', '347385_1731589289356', 'December 2019'],
    ['A21N', 'A321LR', 20, 'EIN11J', 'EI115', '347385_1706702257237', 'December 2019'],
    ['A330-743L', 'Beluga XL', 7, 'BGA113J', '', '347385_1682711188994', 'November 2021'],
  ] as const) {
    await page.getByRole('button', { name: 'Aircraft All aircraft' }).click()
    await page.getByPlaceholder('Search aircraft').fill(query)
    await page.getByRole('option', { name: new RegExp(label) }).click()
    await expect(page.locator('h1')).toHaveText(total + ' routes')
    await expect(page.locator('.selected .meta b')).toHaveText(label)
    await expect(page.locator('.selected .carrier small')).toHaveText(flight ? flight + ' · ' + call : call)
    const url = new URL((await page.locator('.strip .simbrief').getAttribute('href'))!)
    expect(url.searchParams.get('callsign')).toBe(call)
    expect(url.searchParams.get('type')).toBe(profile)
    expect(url.searchParams.get('fltnum')).toBe(flight ? flight.slice(2) : null)
    await page.getByText('Route details').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(period)
    await expect(dialog).toContainText(flight ? 'Flight ' + flight : 'No commercial flight number')
    await dialog.getByRole('button', { name: 'Copy flight' }).click()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('Callsign ' + call)
    if (flight) expect(copied).toContain('Flight ' + flight)
    else expect(copied).toContain('LFBO → EDHI')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Clear Aircraft' }).click()
  }
})

test('Beluga XL route stays distinct from the A330-300 on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('button', { name: 'Aircraft All aircraft' }).click()
  await page.getByRole('option', { name: /Beluga XL/ }).click()
  await page.getByRole('button', { name: 'Arrival Any airport' }).click()
  await page.getByPlaceholder('Search arrival').fill('CEG')
  await page.getByRole('option', { name: /Hawarden/ }).click()
  await page.getByRole('button', { name: 'Show 2 routes' }).click()
  await expect(page.locator('article')).toHaveCount(2)
  await expect(page.locator('.selected .journey b').last()).toHaveText('EGNR')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})
test('mobile list, map and filters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.card').nth(1).click()
  await expect(page.locator('.strip')).toContainText('SIA207')
  await expect(page.locator('.pin').first()).toBeVisible()
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('button', { name: 'Aircraft All aircraft' }).click()
  await page.getByRole('option', { name: 'All A350 variants' }).click()
  await page.getByRole('button', { name: 'Show 261 routes' }).click()
  await expect(page.locator('h1')).toHaveText('261 routes')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test('SimBrief opens a new tab for the selected flight without changing the explorer', async ({ page, context }) => {
  // Capture the real popup navigation without requiring an external account.
  await context.route('https://dispatch.simbrief.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Dispatch</title>' }),
  )
  await page.goto('/')
  const link = page.getByRole('link', { name: /Open in SimBrief/ })
  const original = page.url()
  const popup = page.waitForEvent('popup')
  await link.click()
  const tab = await popup
  await tab.waitForLoadState()
  const url = new URL(tab.url())
  expect(url.origin + url.pathname).toBe('https://dispatch.simbrief.com/options/custom')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    airline: 'BAW', callsign: 'BAW700W', fltnum: '700', orig: 'EGLL', dest: 'LOWW',
    type: 'A320', deph: '12', depm: '02', steh: '1', stem: '44',
  })
  expect(await tab.evaluate(() => window.opener)).toBeNull()
  await tab.close()
  expect(page.url()).toBe(original)

  await page.locator('.card').filter({ hasText: 'SIA207' }).click()
  const second = new URL((await link.getAttribute('href'))!)
  expect(Object.fromEntries(second.searchParams)).toMatchObject({
    type: 'A359', orig: 'WSSS', dest: 'YMML', callsign: 'SIA207', deph: '00', depm: '15',
  })
  await page.locator('.card').filter({ hasText: 'QTR4LA' }).click()
  await page.getByText('Route details').click()
  const details = page.getByRole('dialog').getByRole('link', { name: /Open in SimBrief/ })
  await expect(details).toHaveAttribute('target', '_blank')
  const third = new URL((await details.getAttribute('href'))!)
  expect(third.searchParams.get('type')).toBe('A35K')
  expect(third.searchParams.get('callsign')).toBe('QTR4LA')
  expect(third.searchParams.has('fltnum')).toBe(false)
})

test('link previews have absolute image URLs before JavaScript runs', async ({ request, baseURL }) => {
  const html = await request.get('/', { headers: { 'User-Agent': 'Discordbot/2.0' } })
  expect(html.ok()).toBeTruthy()
  const body = await html.text()
  const origin = new URL(baseURL!).origin
  expect(body).toContain('property="og:url" content="' + origin + '/"')
  expect(body).toContain('property="og:image" content="' + origin + '/routeviasim.png"')
  expect(body).toContain('name="twitter:image" content="' + origin + '/routeviasim.png"')
  const image = await request.get('/routeviasim.png')
  expect(image.headers()['content-type']).toBe('image/png')
  const png = await image.body()
  expect(png.readUInt32BE(16)).toBe(1200)
  expect(png.readUInt32BE(20)).toBe(630)
})

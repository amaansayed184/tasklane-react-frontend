// Run against a local, seeded test database. Never send demo passwords to another origin.
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const full = process.env.TASKLANE_FULL_TEST === '1';
const key = 'Check-' + randomBytes(8).toString('hex');
const front = 'http://127.0.0.1:5179';
const api = 'http://127.0.0.1:8019';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
let created = false;
mkdirSync('test-results', { recursive: true });
async function pageAt(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8500);
  page.on('pageerror', (err) => errors.push(err.name));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status());
  });
  await page.route('**/*', (route) =>
    [front, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.goto(front);
  return page;
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
const heading = (p, name) => p.getByRole('heading', { name, level: 1, exact: true });
async function login(p, name) {
  await p.getByLabel('Email address').fill(name + '@tasklane.test');
  await p.getByLabel('Password').fill('DemoOnly!2026');
  await button(p, 'Sign in').click();
  await heading(p, 'Projects').waitFor();
}
async function capture(p, name) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  const clipped = await p.evaluate(
    () =>
      document.documentElement.scrollWidth > innerWidth ||
      Array.from(document.querySelectorAll('.row, .list, .filters, .card')).some(
        (e) => e.scrollWidth > e.clientWidth + 1,
      ),
  );
  assert.equal(clipped, false, 'Unexpected horizontal overflow in ' + name);
  const badges = await p.evaluate(() =>
    Array.from(document.querySelectorAll('span.pill svg')).every((icon) => {
      const box = icon.parentElement.getBoundingClientRect(),
        glyph = icon.getBoundingClientRect();
      return glyph.left >= box.left && glyph.right <= box.right;
    }),
  );
  assert.ok(badges, 'Status icon outside its badge in ' + name);
  await p.screenshot({
    path: 'test-results/' + name + '.png',
    fullPage: !['mobile-form', 'admin-projects'].includes(name),
  });
}
function fixture(action) {
  execFileSync('php', ['../checks/fixture.php', action, key], { stdio: 'pipe' });
}
try {
  const a = await pageAt(1440, 1140);
  await capture(a, 'login');
  await login(a, 'admin');
  await a.getByRole('article', { name: 'Review mobile navigation', exact: true }).waitFor();
  await capture(a, 'admin-projects');
  await a.setViewportSize({ width: 360, height: 800 });
  await capture(a, 'mobile-admin');
  await button(a, 'New task').click();
  await a.getByRole('dialog').waitFor();
  await capture(a, 'mobile-form');
  await button(a, 'Cancel').click();
  await a.setViewportSize({ width: 1440, height: 1140 });
  await a.getByRole('link', { name: /All tasks/ }).click();
  await heading(a, 'All tasks').waitFor();
  await a.getByLabel('Filter status').selectOption('OVERDUE');
  await a.getByRole('article', { name: 'Confirm launch checklist', exact: true }).waitFor();
  assert.ok((await a.getByRole('article').count()) >= 1);
  assert.equal(await a.locator('article:not(:has(.OVERDUE))').count(), 0);
  await a.getByRole('link', { name: 'Projects', exact: true }).click();
  await heading(a, 'Projects').waitFor();
  const s = await pageAt(390, 844);
  await login(s, 'sam');
  assert.equal(await button(s, 'New project').count(), 0);
  assert.equal(
    await s.getByRole('article', { name: 'Write release notes', exact: true }).count(),
    0,
  );
  await capture(s, 'mobile-member');
  await button(s, 'Open menu').click();
  await s.getByRole('link', { name: /My tasks/ }).click();
  await heading(s, 'My tasks').waitFor();
  await s.getByRole('article', { name: 'Review mobile navigation' }).locator('summary').click();
  await s.getByText(/Check focus order/).waitFor();
  await capture(s, 'mobile-tasks');
  console.log('PASS Chrome login, restricted views, task details, admin filter, mobile navigation');
  if (full) {
    await button(a, 'New project').click();
    await a.getByLabel('Project name').fill(key);
    await a.getByLabel('Description').fill('Temporary project for the browser test.');
    await button(a, 'Create project').click();
    const card = a.locator('.card').filter({ hasText: key });
    await card.waitFor();
    created = true;
    await card.click();
    await heading(a, key).waitFor();
    await button(a, 'Edit project').click();
    await a.getByLabel('Description').fill('Updated project description');
    await button(a, 'Save changes').click();
    await a.getByText('Updated project description', { exact: true }).waitFor();
    await button(a, 'New task').click();
    await a.getByLabel('Task title').fill('Late open');
    await a.getByLabel('Description').fill('Browser test assignment');
    await a.getByLabel('Assign to').selectOption({ label: 'Sam Rivera · sam@tasklane.test' });
    await a.getByLabel('Priority').selectOption('HIGH');
    await a
      .getByLabel('Due date (UTC)')
      .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
    await button(a, 'Create task').click();
    await a.getByRole('article', { name: 'Late open' }).waitFor();
    await button(a, 'Edit Late open').click();
    await a.getByLabel('Priority').selectOption('LOW');
    await button(a, 'Save changes').click();
    await a.locator('article .LOW').waitFor();
    await button(s, 'Refresh workspace').click();
    await s.getByLabel('Search tasks').fill('Late open');
    await s.getByLabel('Status for Late open').selectOption('IN_PROGRESS');
    await s.locator('article .IN_PROGRESS').waitFor();
    console.log(
      'PASS project creation/edit, task assignment/edit, assignee search and status change',
    );
    fixture('advance');
    execFileSync(process.env.PYTHON || 'python', ['manage.py', 'mark_overdue'], {
      cwd: '../django-overdue',
      stdio: 'pipe',
    });
    await button(s, 'Refresh workspace').click();
    await s.locator('article .OVERDUE').waitFor();
    assert.equal(await s.locator('article select,article button').count(), 0);
    await button(a, 'Refresh workspace').click();
    await button(a, 'Close Late open').click();
    await button(a, 'Close task').click();
    await a.locator('article .CLOSED').waitFor();
    await button(s, 'Refresh workspace').click();
    await s.locator('article .CLOSED').waitFor();
    console.log('PASS Django sweep, locked member view, admin close, CLOSED in both browsers');
  }
  await button(s, 'Open menu').click();
  for (const p of [a, s]) {
    await button(p, 'Sign out').click();
    await heading(p, 'Welcome back').waitFor();
    assert.equal(await p.evaluate(() => sessionStorage.getItem('tasklane.token')), null);
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS 1440×1140, 360×800 and 390×844 layout, both logouts, no page exceptions or HTTP errors',
  );
} finally {
  await browser.close();
  if (created) fixture('cleanup');
}

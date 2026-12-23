// 在电脑上假装成一部手机, 检查版面和主要功能。用 npm run check 跑。截图存到 screenshots/。
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

let bad = 0;
function check(name, ok, extra = '') {
  if (!ok) bad++;
  console.log(`${ok ? '通过' : '失败'}  ${name}${extra ? '  → ' + extra : ''}`);
}

mkdirSync('screenshots', { recursive: true });
const data = JSON.parse(readFileSync('public/data/results.json', 'utf8'));
const server = await preview({ preview: { port: 4174, host: '127.0.0.1' }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'msedge' });

// 三种手机宽度同时检查
await Promise.all([320, 360, 412].map(async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => !r.url().startsWith(url) && !r.url().startsWith('data:') && outside.push(r.url()));
  page.on('dialog', (d) => d.accept());
  const shot = async (name, fullPage = true) => {
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: `screenshots/${name}-${width}.png`, fullPage });
  };
  const fits = async (name) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    check(`${width} ${name}: 没有左右超出`, w <= width, `${w}`);
  };

  await page.goto(url);
  await page.waitForSelector('.top-1 b');
  check(`${width} 第一奖正确`, (await page.textContent('.top-1 b')) === data.fourd.draws[0].top[0]);
  check(`${width} 23个号码都在`, (await page.locator('.top b, .nums li').count()) === 23);
  await fits('4D');
  const gap = await page.evaluate(() => {
    const box = (li) => { const r = document.createRange(); r.selectNodeContents(li); return r.getBoundingClientRect(); };
    const [a, b] = document.querySelectorAll('.nums li');
    return box(b).left - box(a).right;
  });
  check(`${width} 号码之间有空隙`, gap >= 9, `${gap.toFixed(1)}px`);
  await shot('1-4d-first-screen', false);

  await page.fill('#n4d', '12');
  await page.click('form .btn');
  check(`${width} 不够4个数字会提醒`, (await page.textContent('#msg')).includes('4个数字'));
  for (const n of [data.fourd.draws[0].top[1], '1234']) {
    await page.fill('#n4d', n);
    await page.click('form .btn');
  }
  check(`${width} 中奖有标出`, (await page.locator('.my.won').textContent()).includes('中第二奖'));
  await fits('4D 我的号码');
  await shot('2-4d-mine');
  await page.click('[data-act=older]');
  check(`${width} 上一期`, (await page.textContent('.top-1 b')) === data.fourd.draws[1].top[0]);
  await page.click('[data-act=latest]');

  await page.click('[data-tab=toto]');
  const draw = data.toto.draws[0];
  check(`${width} 多多号码正确`, (await page.locator('.balls .ball').allTextContents()).join() === draw.win.join());
  await shot('3-toto-first-screen', false);
  await page.click('[data-act=pick]');
  const others = Array.from({ length: 49 }, (_, i) => i + 1).filter((n) => !draw.win.includes(n) && n !== draw.extra);
  for (const n of [...draw.win.slice(0, 3), draw.extra, ...others.slice(-2)]) await page.click(`[data-pick="${n}"]`);
  await fits('选号码');
  await shot('4-toto-pick');
  await page.click('[data-act=save-toto]');
  check(`${width} 3个加额外 = 第6组`, (await page.locator('.my.won').textContent()).includes('中第6组'));
  await fits('多多');
  const clear = await page.evaluate(() => document.querySelector('.del').getBoundingClientRect().left - document.querySelector('.set .ball:last-child').getBoundingClientRect().right);
  check(`${width} 删除没有压到号码`, clear >= 0, `${clear.toFixed(1)}px`);
  await shot('5-toto-mine');

  // 离线再打开
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  check(`${width} 没有连去别的网站`, outside.length === 0, outside.join());
  check(`${width} 没有错误`, errors.length === 0, errors.join());
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('.note.warn');
  check(`${width} 离线还能看成绩`, (await page.locator('.balls .ball').count()) === 6);
  check(`${width} 离线有说明`, (await page.locator('.note.warn').first().textContent()).includes('没有网络'));
  check(`${width} 我的号码还在`, (await page.locator('.my').count()) === 1);
  await page.click('[data-del]');
  check(`${width} 可以删除`, (await page.locator('.my').count()) === 0);
  await context.close();
}));

await browser.close();
await new Promise((resolve) => server.httpServer.close(resolve));
console.log(bad ? `\n有 ${bad} 项失败` : '\n全部通过');
process.exit(bad ? 1 : 0);

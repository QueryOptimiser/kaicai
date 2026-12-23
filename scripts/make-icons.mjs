// 用电脑上的 Edge 把图标画成 PNG。只有改图标设计时才需要再跑: node scripts/make-icons.mjs
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const icon = readFileSync('public/icons/icon.svg', 'utf8');
// Android 会把 maskable 图标裁成圆形或方形, 所以底色铺满, 字缩小放中间
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#a30f17"/>
  <circle cx="256" cy="256" r="186" fill="none" stroke="#f2c230" stroke-width="12"/>
  <text x="256" y="332" text-anchor="middle" font-size="216" font-weight="900" font-family="'Microsoft YaHei','Noto Sans SC','PingFang SC',sans-serif" fill="#f2c230">彩</text>
</svg>`;

const jobs = [
  ['public/icons/icon-192.png', icon, 192],
  ['public/icons/icon-512.png', icon, 512],
  ['public/icons/icon-maskable-512.png', maskable, 512],
];

const browser = await chromium.launch({ channel: 'msedge' });
for (const [file, svg, size] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
  console.log('画好了', file);
}
await browser.close();

// 从新加坡博彩公司网站拿成绩, 存进 public/data/results.json。有变化才写。
// 任何一步拿不到或读不懂就报错停下, 旧成绩原封不动。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mergeDraws, parse4d, parseList, parseNext, parseToto } from './parse.mjs';

const SITE = 'https://www.singaporepools.com.sg';
const FILES = `${SITE}/DataFileArchive/Lottery/Output`;
const OUT = new URL('../public/data/results.json', import.meta.url);
const KEEP = 30;

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (error) {
      if (attempt === 3) throw new Error(`拿不到 ${url}: ${error.message} ${error.cause?.message ?? ''}`);
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

async function update(game, old) {
  const { file, page, parse, next } = game;
  const fresh = parse(await get(`${FILES}/${file}_result_top_draws_ch.html`));
  if (!fresh.length) throw new Error(`${file}: 读不到任何一期, 网站可能改版了`);
  let draws = mergeDraws(old?.draws ?? [], fresh, KEEP);

  // 补上缺的旧期数 (第一次跑会补很多, 之后通常没有)
  const list = parseList(await get(`${FILES}/${file}_result_draw_list_ch.html`)).slice(0, KEEP);
  const have = new Set(draws.map((d) => d.no));
  for (const item of list.filter((x) => !have.has(x.no) && x.no < fresh[0].no)) {
    const found = parse(await get(`${SITE}/ch/product/Pages/${page}.aspx?${item.query}`)).filter((d) => d.no === item.no);
    draws = mergeDraws(draws, found, KEEP);
    await new Promise((r) => setTimeout(r, 800));
  }

  const nextDraw = parseNext(await get(`${FILES}/${next}_ch.html`));
  if (!nextDraw) throw new Error(`${file}: 读不到下期日期`);
  return { next: nextDraw, draws };
}

const before = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
const old = before ? JSON.parse(before) : {};
const data = {
  fourd: await update({ file: 'fourd', page: '4d_results', parse: parse4d, next: 'fourd_next_draw_info' }, old.fourd),
  toto: await update({ file: 'toto', page: 'toto_results', parse: parseToto, next: 'toto_next_draw_estimate' }, old.toto),
};
const after = JSON.stringify(data, null, 1) + '\n';
if (after !== before) writeFileSync(OUT, after);
console.log(after === before ? '没有新成绩' : '有更新', '| 4D', data.fourd.draws[0].date, data.fourd.draws.length, '期 | 多多', data.toto.draws[0].date, data.toto.draws.length, '期');

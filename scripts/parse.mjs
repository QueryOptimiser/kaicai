// 把新加坡博彩公司的成绩页面读成资料。
// 宁可不收, 也不收错: 号码的个数、位数、范围有一样不对, 那一期就当作还没公布。

const first = (html, re) => html.match(re)?.[1]?.trim() ?? null;

/** "星期一, 2026年12月21日" → "2026-12-21" */
export function parseDate(text) {
  const m = text?.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
}

/** 一页可能有好几期, 每一期从 drawDate 开始 */
function splitDraws(html) {
  return html.split(/(?=<th[^>]*class='drawDate')/).slice(1).map((part) => ({
    part,
    no: Number(first(part, /class='drawNumber'>\D*(\d+)/)),
    date: parseDate(first(part, /class='drawDate'>([^<]*)/)),
  }));
}

export function parse4d(html) {
  const out = [];
  for (const { part, no, date } of splitDraws(html)) {
    const prize = (name) => first(part, new RegExp(`class='td${name}Prize'>\\s*(\\d{4})\\s*<`));
    const group = (name) => {
      const body = first(part, new RegExp(`class='tbody${name}Prizes'>([\\s\\S]*?)</tbody>`)) ?? '';
      return [...body.matchAll(/<td[^>]*>\s*(\d{4})\s*<\/td>/g)].map((m) => m[1]);
    };
    const top = ['First', 'Second', 'Third'].map(prize);
    const starter = group('Starter');
    const consolation = group('Consolation');
    if (!no || !date || top.includes(null) || starter.length !== 10 || consolation.length !== 10) continue;
    out.push({ no, date, top, starter, consolation });
  }
  return out;
}

export function parseToto(html) {
  const out = [];
  for (const { part, no, date } of splitDraws(html)) {
    const win = [1, 2, 3, 4, 5, 6].map((i) => Number(first(part, new RegExp(`class='win${i}'>\\s*(\\d+)\\s*<`))));
    const extra = Number(first(part, /class='additional'>\s*(\d+)\s*</));
    const all = [...win, extra];
    if (!no || !date || all.some((n) => n < 1 || n > 49) || new Set(all).size !== 7) continue;

    const jackpot = first(part, /class='jackpotPrize'>\s*(\$[\d,]+)\s*</);
    const table = first(part, /tableWinningShares'>([\s\S]*?)<\/table>/) ?? '';
    const rows = [...table.matchAll(/第\s*([1-7])\s*组\s*<\/td>\s*<td[^>]*>\s*(\$[\d,]+|-)\s*<\/td>\s*<td[^>]*>\s*([\d,]+|-)\s*<\/td>/g)];
    const groups = rows.map((m) => ({ amount: m[2] === '-' ? null : m[2], shares: m[3] === '-' ? null : m[3] }));
    // 号码先公布, 奖金份额晚一点才有
    const ready = groups.length === 7 && groups.some((g) => g.amount);
    out.push({ no, date, win, extra, jackpot, groups: ready ? groups : null });
  }
  return out;
}

export function parseNext(html) {
  const date = parseDate(html);
  return date ? { date, jackpot: first(html, /估计\s*(\$[\d,]+)/) } : null;
}

/** 期数清单, 新的在前 */
export function parseList(html) {
  return [...html.matchAll(/<option\b([^>]*)>/g)]
    .map((m) => ({
      no: Number(first(m[1], /\bvalue='(\d+)'/)),
      query: first(m[1], /queryString='(sppl=[A-Za-z0-9+/=%]+)'/),
    }))
    .filter((x) => x.no && x.query);
}

/** 同一期以新拿到的为准; 新的在前, 只留最近几期 */
export function mergeDraws(old, fresh, keep) {
  const byNo = new Map(old.map((d) => [d.no, d]));
  for (const d of fresh) byNo.set(d.no, d);
  return [...byNo.values()].sort((a, b) => b.no - a.no).slice(0, keep);
}

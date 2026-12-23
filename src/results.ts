// 成绩资料的格式, 和 "对号码" 的规则。
import type { SgNow } from './sgtime';
import { weekday } from './sgtime';

export interface FourdDraw { no: number; date: string; top: string[]; starter: string[]; consolation: string[] }
export interface TotoGroup { amount: string | null; shares: string | null }
export interface TotoDraw { no: number; date: string; win: number[]; extra: number; jackpot: string | null; groups: TotoGroup[] | null }
export interface NextDraw { date: string; jackpot: string | null }
export interface Results {
  fourd: { next: NextDraw; draws: FourdDraw[] };
  toto: { next: NextDraw; draws: TotoDraw[] };
}

export function isResults(x: unknown): x is Results {
  const r = x as Results | null;
  return !!r && [r.fourd, r.toto].every((g) => !!g?.next?.date && Array.isArray(g.draws) && g.draws.length > 0);
}

export const TOP_NAMES = ['第一奖', '第二奖', '第三奖'];

/** 号码要完全一样才算中。同一个号码有可能中两个奖, 所以回传全部。 */
export function check4d(number: string, draw: FourdDraw): string[] {
  return [
    ...draw.top.flatMap((n, i) => (n === number ? [TOP_NAMES[i]] : [])),
    ...draw.starter.filter((n) => n === number).map(() => '入围奖'),
    ...draw.consolation.filter((n) => n === number).map(() => '安慰奖'),
  ];
}

export interface TotoCheck { matched: number; extra: boolean; group: number | null }

/** 普通投注 (6 个号码) 中第几组。3 个号码起才有奖。 */
export function checkToto(numbers: number[], draw: TotoDraw): TotoCheck {
  const matched = numbers.filter((n) => draw.win.includes(n)).length;
  const extra = numbers.includes(draw.extra);
  let group: number | null = null;
  if (matched === 6) group = 1;
  else if (matched >= 3) group = (5 - matched) * 2 + (extra ? 2 : 3);
  return { matched, extra, group };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function dateText(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${m}月${d}日 星期${'日一二三四五六'[weekday(y, m, d)]}`;
}

export interface Status { text: string; warn: boolean }

/** 下期几时开; 开了还没出成绩; 或者资料太旧 */
export function statusOf(next: NextDraw, latest: string, now: SgNow): Status {
  const today = `${now.y}-${pad(now.m)}-${pad(now.d)}`;
  if (latest >= next.date) return { text: '', warn: false };
  if (next.date > today) return { text: `下期：${dateText(next.date)} 傍晚6点半`, warn: false };
  if (next.date < today) return { text: `${dateText(next.date)}的成绩还没收到`, warn: true };
  return now.hour * 60 + now.minute < 18 * 60 + 30
    ? { text: '今天傍晚6点半开彩', warn: false }
    : { text: '今晚的成绩还没出来，请等一下', warn: true };
}

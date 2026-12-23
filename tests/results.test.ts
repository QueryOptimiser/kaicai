import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mergeDraws, parse4d, parseList, parseNext, parseToto } from '../scripts/parse.mjs';
import { check4d, checkToto, dateText, isResults, statusOf } from '../src/results';

const fx = (f: string) => readFileSync(`tests/fixtures/${f}.html`, 'utf8');
const fourd = parse4d(fx('4d-top'));
const toto = parseToto(fx('toto-top'));

describe('读官方页面', () => {
  it('万字票', () => {
    expect(fourd).toHaveLength(6);
    expect(fourd[0]).toEqual({
      no: 5578, date: '2026-12-23', top: ['3385', '2632', '9365'],
      starter: ['0907', '1390', '2050', '2318', '3039', '6039', '6290', '7179', '9348', '9874'],
      consolation: ['2354', '4292', '5316', '5589', '5996', '6959', '7466', '8026', '9004', '9702'],
    });
  });
  it('多多', () => {
    expect(toto).toHaveLength(6);
    expect(toto[0]).toMatchObject({ no: 4245, date: '2026-12-21', win: [1, 3, 38, 40, 44, 46], extra: 34, jackpot: '$1,291,143' });
    expect(toto[0].groups![0]).toEqual({ amount: null, shares: null });
    expect(toto[0].groups![6]).toEqual({ amount: '$10', shares: '90,390' });
  });
  it('下期和清单', () => {
    expect(parseNext(fx('4d-next'))).toEqual({ date: '2026-12-26', jackpot: null });
    expect(parseNext(fx('toto-next'))).toEqual({ date: '2026-12-24', jackpot: '$2,500,000' });
    expect(parseList(fx('toto-list'))[0]).toEqual({ no: 4245, query: 'sppl=RHJhd051bWJlcj00MjQ1' });
  });
  it('号码不齐或不对就不收', () => {
    expect(parse4d(fx('4d-top').replace('>3385<', '>-<'))).toHaveLength(5);
    expect(parse4d(fx('4d-top').replace('<td>0907</td>', '<td></td>'))).toHaveLength(5);
    expect(parseToto(fx('toto-top').replace("class='win1'>1<", "class='win1'><"))).toHaveLength(5);
    expect(parseToto(fx('toto-top').replace("class='win1'>1<", "class='win1'>50<"))).toHaveLength(5);
    expect(parse4d('<html>Object Moved</html>')).toEqual([]);
  });
  it('奖金份额还没公布时, 号码照收', () => {
    const early = parseToto(fx('toto-top').replace(/tableWinningShares/, 'x'));
    expect(early[0].win).toEqual([1, 3, 38, 40, 44, 46]);
    expect(early[0].groups).toBeNull();
  });
  it('合并: 新的盖旧的, 新的在前', () => {
    expect(mergeDraws([{ no: 1, v: 'a' }, { no: 2, v: 'a' }], [{ no: 3 }, { no: 2, v: 'b' }], 2)).toEqual([{ no: 3 }, { no: 2, v: 'b' }]);
  });
});

describe('对号码', () => {
  it('万字票要完全一样', () => {
    expect(check4d('3385', fourd[0])).toEqual(['第一奖']);
    expect(check4d('0907', fourd[0])).toEqual(['入围奖']);
    expect(check4d('9702', fourd[0])).toEqual(['安慰奖']);
    expect(check4d('5833', fourd[0])).toEqual([]);
  });
  // 开奖 1 3 38 40 44 46, 额外 34
  it.each([
    [[1, 3, 38, 40, 44, 46], 1],
    [[1, 3, 38, 40, 44, 34], 2],
    [[1, 3, 38, 40, 44, 2], 3],
    [[1, 3, 38, 40, 34, 2], 4],
    [[1, 3, 38, 40, 5, 2], 5],
    [[1, 3, 38, 34, 5, 2], 6],
    [[1, 3, 38, 6, 5, 2], 7],
    [[1, 3, 34, 6, 5, 2], null],
    [[7, 8, 9, 6, 5, 2], null],
  ])('多多 %j → 第 %s 组', (numbers, group) => {
    expect(checkToto(numbers, toto[0]).group).toBe(group);
  });
});

describe('提示', () => {
  const next = { date: '2026-12-26', jackpot: null };
  const at = (d: number, hour: number, minute = 0) => ({ y: 2026, m: 12, d, hour, minute });
  it('日期', () => expect(dateText('2026-12-23')).toBe('12月23日 星期三'));
  it('开彩前后', () => {
    expect(statusOf(next, '2026-12-23', at(24, 9))).toEqual({ text: '下期：12月26日 星期六 傍晚6点半', warn: false });
    expect(statusOf(next, '2026-12-23', at(26, 18, 29)).text).toBe('今天傍晚6点半开彩');
    expect(statusOf(next, '2026-12-23', at(26, 18, 30))).toMatchObject({ warn: true });
    expect(statusOf(next, '2026-12-23', at(27, 8))).toEqual({ text: '12月26日 星期六的成绩还没收到', warn: true });
    expect(statusOf(next, '2026-12-26', at(26, 19)).text).toBe('');
  });
});

it('现在存着的成绩格式正确', () => {
  const data = JSON.parse(readFileSync('public/data/results.json', 'utf8'));
  expect(isResults(data)).toBe(true);
  for (const d of data.fourd.draws) for (const n of [...d.top, ...d.starter, ...d.consolation]) expect(n).toMatch(/^\d{4}$/);
});

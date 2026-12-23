// 存在手机里的东西: 上次的成绩, 和他自己的号码。不会传出去。
import { isResults, type Results } from './results';

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 存不了就算了, 这次照样能用 */
  }
}

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

export function loadResults(): Results | null {
  const r = read('kaicai-results');
  return isResults(r) ? r : null;
}
export const saveResults = (r: Results) => write('kaicai-results', r);

export const loadMy4d = (): string[] =>
  list(read('kaicai-my-4d')).filter((n): n is string => typeof n === 'string' && /^\d{4}$/.test(n));
export const saveMy4d = (n: string[]) => write('kaicai-my-4d', n);

export const loadMyToto = (): number[][] =>
  list(read('kaicai-my-toto')).filter(
    (s): s is number[] =>
      Array.isArray(s) && s.length === 6 && new Set(s).size === 6 && s.every((n) => Number.isInteger(n) && n >= 1 && n <= 49),
  );
export const saveMyToto = (n: number[][]) => write('kaicai-my-toto', n);

export const loadTab = (): 'fourd' | 'toto' => (read('kaicai-tab') === 'toto' ? 'toto' : 'fourd');
export const saveTab = (t: 'fourd' | 'toto') => write('kaicai-tab', t);

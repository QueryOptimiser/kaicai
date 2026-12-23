// 新加坡时间 (UTC+8, 没有夏令时)。不管手机设成哪个时区, 一律用新加坡时间。

const SG_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface SgNow {
  y: number;
  m: number;
  d: number;
  hour: number;
  minute: number;
}

export function sgNow(epochMs: number = Date.now()): SgNow {
  const t = new Date(epochMs + SG_OFFSET_MS);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
  };
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 0 = 星期日 … 6 = 星期六 */
export function weekday(y: number, m: number, d: number): number {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addMonths(y: number, m: number, delta: number): { y: number; m: number } {
  const n = y * 12 + (m - 1) + delta;
  return { y: Math.floor(n / 12), m: (((n % 12) + 12) % 12) + 1 };
}

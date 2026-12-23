import { registerServiceWorker } from './pwa';
import { check4d, checkToto, dateText, isResults, statusOf, TOP_NAMES, type FourdDraw, type Results, type TotoDraw } from './results';
import { sgNow } from './sgtime';
import { loadMy4d, loadMyToto, loadResults, loadTab, saveMy4d, saveMyToto, saveResults, saveTab } from './store';

const app = document.getElementById('app')!;
let results: Results | null = loadResults();
let tab = loadTab();
let index = 0; // 0 = 最新一期
let failed = false;
let loading = false;
let picking = false; // 正在选多多号码
let picked: number[] = [];
let my4d = loadMy4d();
let myToto = loadMyToto();

const arrow = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

function grid4d(title: string, numbers: string[]): string {
  const cells = numbers.map((n) => `<li${my4d.includes(n) ? ' class="hit"' : ''}>${n}</li>`).join('');
  return `<section class="card"><h2>${title}</h2><ul class="nums">${cells}</ul></section>`;
}

function view4d(draw: FourdDraw): string {
  const top = draw.top
    .map((n, i) => `<div class="top top-${i + 1}${my4d.includes(n) ? ' hit' : ''}"><span>${TOP_NAMES[i]}</span><b>${n}</b></div>`)
    .join('');
  const mine = my4d
    .map((n, i) => {
      const prizes = check4d(n, draw);
      return row(`<b class="my-4d">${n}</b>`, prizes.length ? `中${prizes.join('、')}` : '没中', prizes.length > 0, i, n);
    })
    .join('');
  return `
    <section class="card tops">${top}</section>
    ${grid4d('入围奖', draw.starter)}
    ${grid4d('安慰奖', draw.consolation)}
    <section class="card mine">
      <h2>我的号码</h2>
      ${mine || '<p class="hint">存下常买的号码，每期自动帮你对。</p>'}
      <form class="add" data-form="4d">
        <input id="n4d" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="4个数字" aria-label="4个数字的号码" />
        <button class="btn">存号码</button>
      </form>
      <p class="hint" id="msg" role="status">${my4d.length ? '号码要完全一样才算中。' : ''}</p>
    </section>`;
}

const ball = (n: number, cls = '') => `<span class="ball ${cls}">${n}</span>`;

function viewToto(draw: TotoDraw): string {
  const groups = draw.groups
    ? `<table><thead><tr><th>组别</th><th>每份奖金</th><th>中奖份数</th></tr></thead><tbody>${draw.groups
        .map((g, i) => `<tr><td>第${i + 1}组</td><td>${g.amount ?? '没人中'}</td><td>${g.shares ?? '—'}</td></tr>`)
        .join('')}</tbody></table>`
    : '<p class="hint">各组奖金还没公布，请晚一点再看。</p>';
  const mine = myToto
    .map((set, i) => {
      const r = checkToto(set, draw);
      const balls = set.map((n) => ball(n, draw.win.includes(n) ? 'small on' : n === draw.extra ? 'small extra' : 'small')).join('');
      const amount = r.group ? draw.groups?.[r.group - 1].amount : null;
      const text = r.group ? `中第${r.group}组${amount ? ` ${amount}` : ''}` : `没中（对了${r.matched}个${r.extra ? '，加额外号码' : ''}）`;
      return row(`<span class="set">${balls}</span>`, text, r.group !== null, i, set.join(' '));
    })
    .join('');
  const picker = picking
    ? `<p class="hint">选6个号码，已选 <b>${picked.length}</b> 个</p>
       <div class="pick">${Array.from({ length: 49 }, (_, i) => i + 1)
         .map((n) => `<button data-pick="${n}" aria-pressed="${picked.includes(n)}">${n}</button>`)
         .join('')}</div>
       <div class="add"><button class="btn plain" data-act="cancel">取消</button>
       <button class="btn" data-act="save-toto"${picked.length === 6 ? '' : ' disabled'}>存号码</button></div>`
    : '<div class="add"><button class="btn" data-act="pick">加号码</button></div>';
  return `
    <section class="card">
      <h2>开奖号码</h2>
      <div class="balls">${draw.win.map((n) => ball(n)).join('')}</div>
      <div class="extra-row"><span>额外号码</span>${ball(draw.extra, 'extra')}</div>
      ${draw.jackpot ? `<div class="jackpot"><span>第1组奖金</span><b>${draw.jackpot}</b></div>` : ''}
    </section>
    <section class="card mine">
      <h2>我的号码</h2>
      ${mine || (picking ? '' : '<p class="hint">存下常买的号码，每期自动帮你对。</p>')}
      ${picker}
      ${myToto.length ? '<p class="hint">只对普通投注（6个号码）。</p>' : ''}
    </section>
    <section class="card"><h2>各组奖金</h2>${groups}</section>`;
}

function row(number: string, text: string, won: boolean, i: number, label: string): string {
  return `<div class="my${won ? ' won' : ''}"><div>${number}<span class="verdict">${text}</span></div>
    <button class="del" data-del="${i}" aria-label="删除 ${label}">删除</button></div>`;
}

function render(): void {
  const tabs = `<nav class="tabs">
    <button data-tab="fourd" aria-pressed="${tab === 'fourd'}">万字票 4D</button>
    <button data-tab="toto" aria-pressed="${tab === 'toto'}">多多 TOTO</button></nav>`;

  if (!results) {
    app.innerHTML = `${tabs}<main><section class="card"><p class="empty">${
      failed ? '拿不到成绩。请看看有没有网络，再按下面的按钮。' : '正在拿成绩……'
    }</p>${failed ? '<div class="add"><button class="btn" data-act="refresh">再试一次</button></div>' : ''}</section></main>`;
    return;
  }

  const game = results[tab];
  index = Math.min(index, game.draws.length - 1);
  const draw = game.draws[index];
  const status = statusOf(game.next, game.draws[0].date, sgNow());
  const jackpot = !status.warn && game.next.jackpot ? `<br />第1组奖金估计 <b>${game.next.jackpot}</b>` : '';
  const body = tab === 'fourd' ? view4d(results.fourd.draws[index]) : viewToto(results.toto.draws[index]);

  app.innerHTML = `${tabs}
    <div class="bar">
      <button class="nav-btn" data-act="older" aria-label="上一期"${index === game.draws.length - 1 ? ' disabled' : ''}>${arrow('M15 5l-7 7 7 7')}</button>
      <div class="when"><b>${dateText(draw.date)}</b><span>${draw.date.slice(0, 4)}年 第${draw.no}期${index === 0 ? ' · 最新' : ''}</span></div>
      <button class="nav-btn" data-act="newer" aria-label="下一期"${index === 0 ? ' disabled' : ''}>${arrow('M9 5l7 7-7 7')}</button>
    </div>
    <main>
      ${failed ? '<p class="note warn">没有网络，这是上次存下的成绩。</p>' : ''}
      ${index > 0 ? '<button class="btn wide" data-act="latest">回到最新一期</button>' : ''}
      ${index === 0 && status.warn ? `<p class="note warn">${status.text}</p>` : ''}
      ${body}
      ${index === 0 && !status.warn && status.text ? `<p class="note">${status.text}${jackpot}</p>` : ''}
      <button class="btn wide" data-act="refresh"${loading ? ' disabled' : ''}>${loading ? '正在更新……' : '更新成绩'}</button>
      <p class="foot">成绩来自新加坡博彩公司网站，领奖以官方公布为准。<br />这不是官方 app。没有广告，不卖彩票。</p>
    </main>`;
}

/** 重画时不打断他正在打的号码 */
function renderKeepingInput(): void {
  const input = document.getElementById('n4d') as HTMLInputElement | null;
  const value = input?.value ?? '';
  const focused = !!input && document.activeElement === input;
  render();
  const next = document.getElementById('n4d') as HTMLInputElement | null;
  if (next) {
    next.value = value;
    if (focused) next.focus({ preventScroll: true });
  }
}

async function refresh(): Promise<void> {
  if (loading) return;
  loading = true;
  renderKeepingInput();
  try {
    const res = await fetch(`./data/results.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const data: unknown = res.ok ? await res.json() : null;
    if (!isResults(data)) throw new Error('bad data');
    // 正在看旧的一期时, 有新成绩也留在原来那一期
    const viewing = index > 0 ? results?.[tab].draws[index]?.no : undefined;
    results = data;
    saveResults(data);
    if (viewing !== undefined) index = Math.max(0, data[tab].draws.findIndex((d) => d.no === viewing));
    failed = false;
  } catch {
    failed = true;
  }
  loading = false;
  renderKeepingInput();
}

app.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  const { tab: toTab, act, del, pick } = button.dataset;

  if (toTab === 'fourd' || toTab === 'toto') {
    tab = toTab;
    saveTab(tab);
    index = 0;
    picking = false;
    render();
    scrollTo(0, 0);
  } else if (pick) {
    const n = Number(pick);
    if (picked.includes(n)) picked = picked.filter((x) => x !== n);
    else if (picked.length < 6) picked.push(n);
    render();
  } else if (del) {
    const i = Number(del);
    const name = tab === 'fourd' ? my4d[i] : myToto[i].join(' ');
    if (!confirm(`删除 ${name}？`)) return;
    if (tab === 'fourd') saveMy4d((my4d = my4d.filter((_, k) => k !== i)));
    else saveMyToto((myToto = myToto.filter((_, k) => k !== i)));
    render();
  } else if (act === 'older' || act === 'newer' || act === 'latest') {
    index = act === 'latest' ? 0 : index + (act === 'older' ? 1 : -1);
    render();
  } else if (act === 'refresh') {
    void refresh();
  } else if (act === 'pick' || act === 'cancel') {
    picking = act === 'pick';
    picked = [];
    render();
  } else if (act === 'save-toto' && picked.length === 6) {
    const set = [...picked].sort((a, b) => a - b);
    if (!myToto.some((s) => s.join() === set.join())) saveMyToto((myToto = [...myToto, set]));
    picking = false;
    render();
  }
});

app.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.getElementById('n4d') as HTMLInputElement;
  const n = input.value.trim();
  if (!/^\d{4}$/.test(n)) {
    document.getElementById('msg')!.textContent = '请打4个数字，例如 0123。';
    input.focus();
    return;
  }
  if (!my4d.includes(n)) saveMy4d((my4d = [...my4d, n]));
  render();
});

render();
void refresh();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void refresh();
});
// 开着不关时, 每两分钟看一次有没有新成绩
setInterval(() => {
  if (document.visibilityState === 'visible') void refresh();
}, 120_000);
registerServiceWorker(() => {});

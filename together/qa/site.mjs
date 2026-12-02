// node qa/site.mjs <base> <hostKey> [shotsDir]  – режим «правим сайт вместе»
// экран / и пульт ведущего + три участника + один вызов агента через curl, одновременно; состояние должно быть чистым
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW);
const [base, key, shots = 'shots'] = process.argv.slice(2);
const res = [];
const ok = (name, pass, info = '') => { res.push(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); console.log(res.at(-1)); };
const b = await chromium.launch();
const errs = [];
const watch = p => { p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' && !/429|423/.test(m.text())) errs.push(m.text()); }); };
const staff = async c => { if (process.env.STAFF) { const p = await c.newPage(); await p.goto('https://aimindset.org/?aim_staff=1').catch(() => {}); await p.close(); } return c; };
const ctx = async (w = 1440, h = 900, mob = false) => staff(await b.newContext(mob ? { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } }));

const scr = await (await ctx()).newPage(); watch(scr);
await scr.goto(base + '/'); await scr.waitForSelector('.blk[data-id="homework"]');
const nb = await scr.$$eval('.blk', e => e.length);
ok('экран / – сайт из 7 блоков', nb === 7, `блоков ${nb}`);
const host = await (await ctx()).newPage(); watch(host);
await host.goto(`${base}/host/${key}`); await host.waitForSelector('#freezes');

const ps = [];
for (const n of ['Аня', 'Боря', 'Вика']) {
  const p = await (await ctx()).newPage(); watch(p);
  await p.goto(base + '/p/'); await p.waitForURL(/\/p\/[a-z0-9]+/);
  await p.fill('#nm', n); await p.click('#nmgo'); await p.waitForSelector('#main:not([hidden])');
  await p.waitForSelector('[data-art="site"]');
  ps.push(p);
}
ok('три участника вошли', true);
const code = p => p.url().split('/p/')[1];

// Аня: токен акцента на блоке three, замер до экрана /
await ps[0].click('[data-s="three"]'); await ps[0].click('[data-k="token"]'); await ps[0].click('[data-t="accent"]'); await ps[0].click('[data-v="#2b6fd6"]');
let t0 = Date.now(); await ps[0].click('#act');
await scr.waitForFunction(() => document.querySelector('[data-id="three"]').style.getPropertyValue('--acc') === '#2b6fd6', null, { timeout: 5000 });
ok('экран / видит токен ≤ 3 с', Date.now() - t0 <= 3000, `${Date.now() - t0} мс`);
const hot = await scr.$eval('[data-id="three"]', e => e.classList.contains('hot') && e.querySelector('.blk__who').textContent);
ok('блок подсвечен с подписью «кто и что»', !!hot && hot.includes('Аня'), hot || '');
await scr.waitForTimeout(3300);
ok('подсветка гаснет через 3 с', !(await scr.$eval('[data-id="three"]', e => e.classList.contains('hot'))));

// предел 30 с
const st = await ps[0].evaluate(async c => (await fetch('/api/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: c, art: 'site', scope: 'map', changes: { layout: 'grid' } }) })).status, code(ps[0]));
ok('предел 30 с держит сервер', st === 429, `status=${st}`);

// Боря: раскладка map → grid
await ps[1].click('[data-k="layout"]'); await ps[1].click('[data-s="map"]'); await ps[1].click('[data-v="grid"]'); await ps[1].click('#act');
await scr.waitForFunction(() => document.querySelector('[data-id="map"]').dataset.layout === 'grid', null, { timeout: 4000 });
ok('раскладка блока меняется', true);

// Вика: текст заголовка homework
await ps[2].click('[data-k="text"]'); await ps[2].click('[data-s="homework"]'); await ps[2].click('[data-f="title"]');
await ps[2].fill('#txt', 'одна форма к седьмому декабря'); await ps[2].click('#act');
await scr.waitForFunction(() => document.querySelector('[data-id="homework"] .blk__title').textContent === 'одна форма к седьмому декабря', null, { timeout: 4000 });
ok('текст блока меняется', true);

// агент через curl: код четвёртого участника, правка ipad
const j = JSON.parse(execFileSync('curl', ['-s', '-X', 'POST', base + '/api/join', '-H', 'Content-Type: application/json', '-d', '{}']).toString());
execFileSync('curl', ['-s', '-X', 'POST', base + '/api/name', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ code: j.code, name: 'агент Гоши' })]);
const bad = execFileSync('curl', ['-s', '-X', 'POST', base + '/api/agent', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ code: j.code, block: 'ipad', changes: { css: 'body{display:none}' } })]).toString();
ok('агент: поле вне схемы отклонено', bad.includes('не принимается'), bad);
t0 = Date.now();
const good = execFileSync('curl', ['-s', '-X', 'POST', base + '/api/agent', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ code: j.code, block: 'ipad', changes: { layout: 'band', title: '<b>iPad</b> ведёт сам', size: 'l' } })]).toString();
await scr.waitForFunction(() => document.querySelector('[data-id="ipad"]').dataset.layout === 'band', null, { timeout: 4000 });
ok('агент через curl: правка на экране, HTML вырезан', good.includes('"ok": true') && !good.includes('<b>'), `${Date.now() - t0} мс · ${good}`);

// ведущий: участники, откат, заморозка, версия
await host.waitForFunction(() => document.querySelectorAll('#people tr').length >= 4, null, { timeout: 6000 });
ok('ведущий видит четырёх участников', true);
const ids = await host.$$eval('#acts button[data-id]', bs => bs.map(x => [x.dataset.id, x.closest('.act').textContent]));
const borya = ids.find(x => x[1].includes('Боря'))[0];
await host.click(`#acts button[data-id="${borya}"]`);
await scr.waitForFunction(() => document.querySelector('[data-id="map"]').dataset.layout === 'stack', null, { timeout: 4000 });
ok('откат правки сайта', true);
await host.click('#freezes');
const fz = execFileSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '-X', 'POST', base + '/api/agent', '-H', 'Content-Type: application/json', '-d', JSON.stringify({ code: j.code, block: 'cover', changes: { size: 's' } })]).toString();
ok('заморозка сайта: агенту 423', fz === '423', fz);
await host.click('#freezes');
const nv = await host.$$eval('#vers a', a => a.length);
await host.click('#commit');
await host.waitForFunction(n => document.querySelectorAll('#vers a').length > n, nv, { timeout: 6000 });
const vl = await host.$eval('#vers a', a => a.getAttribute('href'));
const vp = await (await ctx()).newPage(); watch(vp);
await vp.goto(base + vl); await vp.waitForSelector('.vbanner');
const vt = await vp.$eval('[data-id="homework"] .blk__title', e => e.textContent);
ok('версия git и /v/<n> для сайта', vt === 'одна форма к седьмому декабря', `${vl}`);

// дека осталась вторым артефактом
const dk = await (await ctx()).newPage(); watch(dk);
await dk.goto(base + '/deck'); await dk.waitForSelector('.slide');
ok('/deck открывается, 6 кадров', (await dk.$$eval('.slide', e => e.length)) === 6);
await ps[1].waitForTimeout(100);
await ps[1].click('[data-art="deck"]'); await ps[1].click('[data-s="all"]'); await ps[1].click('[data-t="bg"]'); await ps[1].click('[data-v="#f4f1ea"]');
await ps[1].waitForFunction(() => !document.querySelector('#act').disabled, null, { timeout: 35000 });
await ps[1].click('#act');
await dk.waitForFunction(() => document.querySelector('.slide').style.getPropertyValue('--bg') === '#f4f1ea', null, { timeout: 4000 });
ok('правка деки с той же панели', true);

// практика входа
await host.click('#pstart');
await scr.waitForSelector('#pr.on', { timeout: 4000 });
ok('полоса практики на экране /', true, await scr.$eval('#prmain', e => e.textContent));

await scr.screenshot({ path: `${shots}/site-1440.png` });
await scr.screenshot({ path: `${shots}/site-1440-full.png`, fullPage: true });
await host.screenshot({ path: `${shots}/site-host-1440.png` });
await ps[2].screenshot({ path: `${shots}/site-participant-1440.png` });
for (const [name, url] of [['site-390', '/'], ['site-participant-390', '/p/' + code(ps[0])], ['agent-390', '/agent']]) {
  const p = await (await ctx(390, 844, true)).newPage(); watch(p); await p.goto(base + url); await p.waitForTimeout(900);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(`${name} без горизонтальной прокрутки`, sw <= 390, `scrollWidth=${sw}`);
  await p.screenshot({ path: `${shots}/${name}.png` });
}
const ag = await (await ctx()).newPage(); watch(ag); await ag.goto(base + '/agent'); await ag.waitForFunction(() => document.querySelector('#schema').textContent.includes('layout'));
await ag.screenshot({ path: `${shots}/agent-1440.png` });
await host.click('#pstop');
ok('консоль без ошибок', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log(res.filter(x => x.startsWith('FAIL')).length ? 'ИТОГ: есть FAIL' : 'ИТОГ: все PASS');

// сайт итогов года вместе: hero, живой радар и шесть блоков мини-лабы «мой 2026 {итоги}»
const YEAR_NAMES = { hero: '1 hero', radar: '2 радар года', advent: '3 адвент', months: '4 год по месяцам', meetings: '5 встречи', how: '6 как устроено', voxel: '7 воксели года', conf: '8 конференция', card: '9 карточка 2027', join: '10 ведущие' };
const SPH = { work: 'дело', people: 'люди', self: 'я', tails: 'хвосты' };
const RNG = { take: 'беру в 2027', test: 'проверяю в январе', pause: 'на паузе', drop: 'отпускаю' };
const ADV_LIST = ['фотоплёнка', 'календарь', 'заметки', 'переписки', 'диалоги с AI', 'браузер', 'часы и тело', 'траты', 'человек года', 'место года', 'плотные недели', 'тон записей', 'планы и факт', 'хвост', 'конференция', 'заряжало', 'выматывало', 'новое', 'знакомство', 'год на странице', 'встреча 1', 'письмо', 'встреча 2', 'слово года'];
const YEAR = {
  hero: { tag: 'мини-лаба AI Mindset · 19–28 декабря 2026', title: 'мой 2026 {итоги}', lead: 'собери свой год на одной странице из фото, календаря и заметок. AI складывает его в ленту и радар, на Demo Day показываешь один фрагмент.',
    items: [['даты', 'знакомство сб 19 декабря · встречи пн 21, ср 23 и пн 28 декабря'], ['формат', 'знакомство и три встречи в Zoom, короткое задание между ними'], ['итог', 'дашборд года и один живой вопрос на 2027']] },
  radar: { tag: 'радар года · рисуем вместе', title: 'четыре сферы, четыре кольца', lead: 'каждая точка – одна строка чьего-то года: что беру в 2027, что проверяю, что ставлю на паузу, что отпускаю.', items: [] },
  advent: { tag: 'адвент с 1 декабря', title: 'окошко в день до Нового года', lead: 'твой год уже записан: в фото, календаре, заметках и диалогах. по окошку в день он собирается в одну картину.',
    items: ADV_LIST.map((t, i) => [String(i + 1), t]) },
  months: { tag: 'свой блок · год по месяцам', title: 'двенадцать карточек года', lead: 'по одной карточке на месяц: что было главным. карточку можно переписать своим текстом.',
    items: [['январь', 'с чего начался год'], ['февраль', 'первая лаба года'], ['март', 'весна и новые люди'], ['апрель', 'одно решение'], ['май', 'место года'], ['июнь', 'лето и тело'], ['июль', 'плотная неделя'], ['август', 'летняя лаба'], ['сентябрь', 'новый сезон'], ['октябрь', 'то, что выматывало'], ['ноябрь', 'осенняя лаба'], ['декабрь', 'слово года']] },
  voxel: { tag: 'свой блок · воксели', title: 'год из кубиков', lead: 'знак AI Mindset и фигурные скобки итогов – собраны из кубиков. вариант «воксели» есть у каждого блока.',
    items: [['кубик', 'один эпизод года'], ['слой', 'одна сфера'], ['фигура', 'весь год вместе']] },
  meetings: { tag: 'знакомство и три встречи', title: 'десять дней декабря', lead: 'встречи в Zoom, между ними короткое задание и чат.',
    items: [['сб 19 · знакомство', 'файл года на руках'], ['пн 21 · встреча 1', 'лента года и обещания'], ['ср 23 · встреча 2', 'радар и годовые кольца'], ['пн 28 · встреча 3', 'Demo Day и карточка 2027']] },
  how: { tag: 'как устроено', title: 'собрать · восстановить · показать', lead: 'источники года превращаются в эпизоды, эпизоды – в ленту и радар.',
    items: [['1 · собрать', 'фото, календарь, заметки, диалоги с AI'], ['2 · восстановить', 'эпизоды года: месяцы, заряд, сфера'], ['3 · показать', 'один фрагмент на Demo Day']] },
  conf: { tag: 'конференция · 15 декабря', title: 'как изменилась жизнь с AI за 2026', lead: 'вечер историй о том, что AI поменял в году: в деле, в людях, во внимании.',
    items: [['истории', 'короткие рассказы участников лаб'], ['вопросы', 'что из этого берём в 2027'], ['вход', 'для всех, кто идёт в мини-лабу']] },
  card: { tag: 'карточка 2027', title: 'одно слово года и один живой вопрос', lead: 'с карточкой уходишь из декабря и идёшь в февральскую лабу «мой 2027».',
    items: [['слово года', 'одно слово на 2026'], ['живой вопрос', 'что проверяю в январе'], ['одно решение', 'что отпускаю']] },
  join: { tag: 'ведут', title: 'Алекс и Анка', lead: 'Алекс – как это устроено. Анка – почему хочется открыть и смотреть.',
    items: [['Алекс Поваляев', 'основатель AI Mindset'], ['Анка Ставенски', 'дизайн и вид года'], ['записаться', 'ссылка в канале AI Mindset']] },
};
const YEAR_FONTS = { plex: "'Plex', ui-monospace, monospace", jetbrains: "'JetBrains Mono', ui-monospace, monospace", grotesk: "'Helvetica Neue', Helvetica, Arial, sans-serif", serif: "Georgia, 'Times New Roman', serif" };
const YEAR_SIZE = { s: 32, m: 46, l: 62, xl: 84 };
Object.assign(NAMES.token, { variant: 'вариант' });
NAMES.font = Object.assign({ plex: 'IBM Plex Mono' }, NAMES.font);
const VAR_NAMES = { a: 'вариант A', b: 'вариант B', c: 'вариант C', v: 'воксели' };
const _vn = valueName;
valueName = function (t, v) { return t === 'variant' ? VAR_NAMES[v] || v : _vn(t, v); };
const _pn = partName;
partName = function (a) { if (a.art !== 'year') return _pn(a); return a.scope === 'all' ? 'весь сайт года' : 'год · ' + YEAR_NAMES[a.scope]; };
const _cl = changesLine;
changesLine = function (a) {
  if (a.changes && a.changes.restore) return `вернул сайт к версии ${a.changes.restore}`;
  if (a.changes && a.changes.point) { const p = a.changes.point; return `точка: ${SPH[p.sphere]} · ${RNG[p.ring]} · «${esc(p.line)}»`; }
  return _cl(a);
};

function yearVars(y, id) {
  const t = Object.assign({}, y.all, y.slides[id] || {});
  const dark = isDark(t.bg);
  const st = [`--acc:${t.accent}`, `--bg:${t.bg}`, `--ink:${dark ? '#f2f2f2' : '#111111'}`, `--dim:${dark ? '#bdbdbd' : '#66655f'}`,
    `--line:${dark ? '#2a2a2a' : '#d9d9d9'}`, `--font:${YEAR_FONTS[t.font] || YEAR_FONTS.plex}`, `--hs:${YEAR_SIZE[t.size] || 46}px`, `--k:${DENS[t.density] || 1}`].join(';');
  return { t, st, dark };
}

// радар: сферы – четверти, кольца – от центра наружу; точка ложится детерминированно от id
function radarSVG(y, t, size) {
  const R = size / 2 - 26, cx = size / 2, cy = size / 2, ringF = [0, .34, .56, .78, 1];
  const quads = { work: [270, 360], people: [0, 90], self: [90, 180], tails: [180, 270] };
  const ink = t.dark ? '#f2f2f2' : '#111111', line = t.dark ? '#3a3a3a' : '#d9d9d9', acc = t.t.accent, v = t.t.variant;
  let g = '';
  if (v === 'b') Object.values(quads).forEach(([a0], i) => { const a = a0 * Math.PI / 180; g += `<path d="M${cx},${cy} L${cx + R * Math.cos(a)},${cy + R * Math.sin(a)} A${R},${R} 0 0 1 ${cx + R * Math.cos(a + Math.PI / 2)},${cy + R * Math.sin(a + Math.PI / 2)} Z" fill="${acc}" opacity="${[.06, .12, .09, .15][i]}"/>`; });
  ringF.slice(1).forEach((f, i) => { g += `<circle cx="${cx}" cy="${cy}" r="${R * f}" fill="none" stroke="${i === 0 && v !== 'c' ? acc : line}" stroke-width="${v === 'c' ? 1 : 1.5}" ${v === 'c' ? 'stroke-dasharray="2 5"' : ''}/>`; });
  g += `<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${line}"/><line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" stroke="${line}"/>`;
  const lab = { work: [cx + R * .7, cy - R - 10], people: [cx + R * .7, cy + R + 20], self: [cx - R * .7, cy + R + 20], tails: [cx - R * .7, cy - R - 10] };
  Object.entries(lab).forEach(([k, [x, yy]]) => { g += `<text x="${x}" y="${yy}" text-anchor="middle" font-size="13" fill="${ink}" font-family="Plex, monospace">${SPH[k]}</text>`; });
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const pts = (y.points || []);
  pts.forEach((p, i) => {
    const ri = ['take', 'test', 'pause', 'drop'].indexOf(p.ring);
    const [a0, a1] = quads[p.sphere];
    const a = (a0 + 8 + hash('a' + p.id) * (a1 - a0 - 16)) * Math.PI / 180;
    const r = R * (ringF[ri] + .15 * (ringF[ri + 1] - ringF[ri]) + hash('r' + p.id) * .7 * (ringF[ri + 1] - ringF[ri]));
    const fresh = i >= pts.length - 3;
    g += `<g class="pt" data-pid="${p.id}"><circle cx="${cx + r * Math.cos(a)}" cy="${cy + r * Math.sin(a)}" r="${fresh ? 7 : 5}" fill="${fresh ? acc : ink}"/>${fresh ? `<circle cx="${cx + r * Math.cos(a)}" cy="${cy + r * Math.sin(a)}" r="12" fill="none" stroke="${acc}"/>` : ''}<title>${esc(p.name)}: ${esc(p.line)}</title></g>`;
  });
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" role="img" aria-label="радар года, точек ${pts.length}">${g}</svg>`;
}

// воксели: изометрические кубики по битовой карте; знак AIM (круг, глаз, улыбка, разрез) и скобки {}
const VOX_AIM = ['....#####....', '..#########..', '.#####.#####.', '####...#.####', '####...#.####', '#######.#####', '#######.#####', '#######.#...#', '.######.####.', '..#####.###..', '....###.##...', '.......#.....', '.......#.....'];
const VOX_BR = ['..##....##..', '.#........#.', '.#........#.', '.#........#.', '#..........#', '.#........#.', '.#........#.', '.#........#.', '..##....##..'];
function voxelSVG(map, acc, ink, s) {
  const w = s, h = s / 2, rows = map.length, cols = Math.max(...map.map(r => r.length));
  const W = (cols + rows) * w + 2 * w, H = (cols + rows) * h + 3 * s;
  const ox = rows * w + w, oy = s * 1.2;
  let g = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (map[r][c] !== '#') continue;
    const x = ox + (c - r) * w, y0 = oy + (c + r) * h;
    const top = acc, left = ink, right = 'rgba(0,0,0,.55)';
    g += `<path d="M${x},${y0} l${w},${h} l-${w},${h} l-${w},-${h}z" fill="${top}"/><path d="M${x - w},${y0 + h} l${w},${h} v${s} l-${w},-${h}z" fill="${left}"/><path d="M${x},${y0 + 2 * h} l${w},-${h} v${s} l-${w},${h}z" fill="${right}"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${Math.min(W, 520)}px" role="img" aria-label="воксельный знак">${g}</svg>`;
}

function renderYear(root, y, jobs, locks) {
  const ids = Object.keys(YEAR);
  if (!root.dataset.built) {
    root.innerHTML = ids.map((id, i) => `<section class="yb" data-id="${id}"><div class="yb__in">
      <div class="yb__head"><span class="yb__n">${String(i + 1).padStart(2, '0')}</span><span class="yb__tag">${esc(YEAR[id].tag)}</span></div>
      <div class="yb__main"><h2 class="yb__title"></h2><p class="yb__lead"></p></div>
      <div class="yb__vox"></div>
      <div class="yb__body">${id === 'radar' ? '<div class="yb__radar"></div><div class="yb__pts"></div>' : `<div class="yb__items">${YEAR[id].items.map(([k, v]) => `<div class="it"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>`}</div>
    </div><div class="yb__who"></div><div class="yb__agent"></div><div class="yb__lock"></div></section>`).join('');
    root.dataset.built = '1';
  }
  ids.forEach(id => {
    const el = root.querySelector(`[data-id="${id}"]`);
    const v = yearVars(y, id);
    if (el.getAttribute('style') !== v.st) el.setAttribute('style', v.st);
    el.dataset.variant = v.t.variant;
    const title = v.t.title || YEAR[id].title;
    el.querySelector('.yb__title').innerHTML = esc(title).replace(/\{([^}]*)\}/g, '<i>{$1}</i>');
    el.querySelector('.yb__lead').textContent = v.t.lead || YEAR[id].lead;
    if (id === 'radar') {
      el.querySelector('.yb__radar').innerHTML = radarSVG(y, v, 520);
      const pts = (y.points || []).slice(-8).reverse();
      el.querySelector('.yb__pts').innerHTML = pts.length ? pts.map(p => `<div class="it"><b>${esc(p.name)} · ${SPH[p.sphere]} · ${RNG[p.ring]}</b><span>${esc(p.line)}</span></div>`).join('') : '<div class="it"><b>точек пока нет</b><span>первая появится с панели участника</span></div>';
    }
    const vx = el.querySelector('.yb__vox');
    const showVox = v.t.variant === 'v' || id === 'voxel';
    const vkey = showVox ? v.t.accent + (v.dark ? 1 : 0) + id : '';
    if (vx.dataset.k !== vkey) { vx.dataset.k = vkey; vx.innerHTML = showVox ? `<div class="vox">${voxelSVG(VOX_AIM, v.t.accent, v.dark ? '#f2f2f2' : '#111111', 16)}${id === 'voxel' || id === 'hero' ? voxelSVG(VOX_BR, v.dark ? '#f2f2f2' : '#111111', v.t.accent, 12) : ''}</div>` : ''; }
    const lk = (locks || {})[id];
    el.classList.toggle('locked', !!lk);
    el.querySelector('.yb__lock').textContent = lk ? `⌧ ${lk.name} правит блок · ещё ${Math.max(0, Math.round(lk.until - (Date.now() / 1000 + (window.__off || 0))))} с` : '';
    const job = (jobs || []).filter(j => j.block === id && (j.status === 'queued' || j.status === 'running')).pop();
    const ag = el.querySelector('.yb__agent');
    ag.textContent = job ? (job.status === 'running' ? `агент переделывает блок ${YEAR_NAMES[id]}… просьба ${job.name}: «${job.ask}»` : `в очереди агента: «${job.ask}» – ${job.name}`) : '';
    el.classList.toggle('working', !!job);
  });
}

// промпт и скрипт для агента участника: смотреть блок → взять замок → одна правка → проверить
function yearPrompt(origin, code, block) {
  return `Ты правишь ОДИН блок общего сайта «мой 2026 {итоги}» AI Mindset. Весь сайт и правила менять нельзя.
Сервер: ${origin} · мой код участника: ${code} · блок: ${block}
Можно менять только: title (до 70 знаков), lead (до 180), variant (a, b, c, v – воксели), accent (#D92027 #FF8C00 #252DA6 #111111), bg (#ffffff #f5f5f5 #fbfbfb #0a0a0a), font (plex jetbrains grotesk serif), size (s m l xl), density (tight normal airy). Без HTML и CSS, тексты по-русски, простыми словами.

Сделай по шагам через curl (весь путь 10–15 секунд):
B=${origin}; C=${code}; K=${block}
# 1. посмотреть блок: текущие поля и кто его держит
curl -s $B/api/year/block/$K
# 2. взять замок на 60 секунд (ответ 409 – блок занят, выбери другой или подожди)
curl -s -X POST $B/api/year/lock -H 'Content-Type: application/json' -d '{"code":"'$C'","block":"'$K'"}'
# 3. одна правка в свой блок (замок снимется сам)
curl -s -X POST $B/api/agent -H 'Content-Type: application/json' -d '{"code":"'$C'","art":"year","block":"'$K'","changes":{"variant":"b","title":"новый заголовок"}}'
# 4. проверить, что правка легла
curl -s $B/api/year/block/$K

Придумай правку на тему итогов года и подставь её в шаг 3 вместо примера. Ответ «гейт не пустил» объясняет причину – исправь поле и повтори один раз. Покажи мне ответы сервера.`;
}

// общая дека: кадры, токены вида, поле точек, рельс практики
const NAMES = {
  token: { accent: 'акцент', bg: 'фон', font: 'шрифт', size: 'размер заголовка', density: 'плотность', shape: 'карточки', emoji: 'знак кадра' },
  font: { mono: 'моно', grotesk: 'гротеск', serif: 'антиква', rounded: 'круглый', condensed: 'узкий' },
  size: { s: 'мелкий', m: 'средний', l: 'крупный', xl: 'огромный' },
  density: { tight: 'тесно', normal: 'обычно', airy: 'просторно' },
  shape: { square: 'углы', soft: 'скругление', pill: 'капсулы', bare: 'без рамки', ink: 'заливка' },
  slide: { all: 'вся дека', cover: '01 обложка', three: '02 три вопроса', forms: '03 формы', overlay: '04 правка поверх', meanings: '05 три мысли', together: '06 сделано вместе' },
};
const FONTS = {
  mono: "'JBM', ui-monospace, Menlo, monospace",
  grotesk: "'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', 'PT Serif', serif",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', 'Nunito', system-ui, sans-serif",
  condensed: "'Avenir Next Condensed', 'Arial Narrow', 'Roboto Condensed', sans-serif-condensed, sans-serif",
};
const SIZE = { s: 4.2, m: 5.4, l: 6.6, xl: 8.2 };
const DENS = { tight: 0.55, normal: 1, airy: 1.6 };
function valueName(token, v) {
  if (token === 'emoji') return v || 'без знака';
  if (token === 'layout') return (NAMES.layout && NAMES.layout[v]) || v;
  return (NAMES[token] && NAMES[token][v]) || v;
}
function isDark(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 110;
}

const SLIDE_HTML = {
  cover: `<div class="tag">F26 · воркшоп 4 · пользоваться</div>
    <h1>как сделать вещь, <span class="mk">которой ты будешь пользоваться</span></h1>
    <div class="sub">мини-дека, которую правят все участники – по одному действию раз в 30 секунд</div>`,
  three: `<div class="tag">три вопроса · один пример на весь вечер</div>
    <h1>что строить · какую форму дать · <span class="mk">проверить в жизни</span></h1>
    <div class="cards c3">
      <div class="card"><b>1 · выбрать</b><span>один вопрос, на который правда нужен ответ</span></div>
      <div class="card"><b>2 · придать форму</b><span>отчёт, сообщение, экран, кнопка, иконка</span></div>
      <div class="card"><b>3 · проверить</b><span>открывает ли человек сам и может ли решить</span></div>
    </div>`,
  forms: `<div class="tag">форма и место</div>
    <h1>один результат – <span class="mk">шесть форм</span></h1>
    <div class="cards c3">
      <div class="card"><b>отчёт</b><span>файл или письмо раз в неделю</span></div>
      <div class="card now"><b>сообщение бота</b><span>приходит само, когда пора решить</span></div>
      <div class="card"><b>экран</b><span>дашборд, открытый каждое утро</span></div>
      <div class="card"><b>команда Raycast</b><span>одним промптом, одной клавишей</span></div>
      <div class="card"><b>расширение Chrome</b><span>там, где трение: вкладки, почта, формы</span></div>
      <div class="card"><b>иконка на телефоне</b><span>страница на экране Домой</span></div>
    </div>`,
  overlay: `<div class="tag">правка поверх</div>
    <h1>поверх любого инструмента <span class="mk">можно сделать свой</span></h1>
    <div class="cards c4">
      <div class="card"><b>1 · дека</b><span>правлю слово на слайде</span></div>
      <div class="card"><b>2 · сайт</b><span>у каждого блока свой режим правки</span></div>
      <div class="card now"><b>3 · общий доступ</b><span>правит команда, всё на нашем сервере</span></div>
      <div class="card"><b>4 · агенты и руки</b><span>агент меняет блоки, руками – слова</span></div>
    </div>`,
  meanings: `<div class="tag">что унести</div>
    <h1>три мысли <span class="mk">вечера</span></h1>
    <div class="cards c3">
      <div class="card"><b>рамка своя</b><span>заготовки ты переписываешь под себя</span></div>
      <div class="card now"><b>одна вещь – много форм</b><span>место там, где проходит твой день</span></div>
      <div class="card"><b>поверх можно сделать своё</b><span>правка, общий доступ, агенты и руки вместе</span></div>
    </div>`,
  together: `<div class="tag">эта дека собрана сейчас</div>
    <h1>сделано <span class="mk">вместе</span></h1>
    <div class="sub" data-together>каждое изменение – одно действие одного человека</div>`,
};

function slideVars(deck, id) {
  const t = Object.assign({}, deck.all, deck.slides[id] || {});
  const dark = isDark(t.bg);
  const ink = dark ? '#f4f2ec' : '#111111';
  const st = [
    `--acc:${t.accent}`, `--bg:${t.bg}`, `--ink:${ink}`, `--mute:${dark ? 'rgba(244,242,236,.6)' : 'rgba(17,17,17,.55)'}`,
    `--line:${dark ? 'rgba(244,242,236,.28)' : 'rgba(17,17,17,.22)'}`,
    `--font:${FONTS[t.font] || FONTS.mono}`, `--h:${SIZE[t.size] || 5.4}cqw`, `--k:${DENS[t.density] || 1}`,
  ].join(';');
  return { t, st };
}

function renderDeck(root, deck, extra) {
  const ids = Object.keys(SLIDE_HTML);
  if (!root.dataset.built) {
    root.innerHTML = ids.map((id, i) => `<section class="slide" data-id="${id}"><div class="num">${String(i + 1).padStart(2, '0')}</div><div class="emo"></div><div class="in">${SLIDE_HTML[id]}</div></section>`).join('');
    root.dataset.built = '1';
  }
  ids.forEach(id => {
    const el = root.querySelector(`[data-id="${id}"]`);
    const { t, st } = slideVars(deck, id);
    if (el.getAttribute('style') !== st) el.setAttribute('style', st);
    el.dataset.shape = t.shape;
    el.querySelector('.emo').textContent = t.emoji || '';
  });
  if (extra && extra.together) {
    const tg = root.querySelector('[data-together]');
    if (tg) tg.textContent = extra.together;
  }
}

// поле точек: сетка 24 px, плотность плывёт по шумовому полю
function field(canvas, getDark) {
  const c = canvas.getContext('2d');
  let w, h, dpr;
  function size() { dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; }
  size(); addEventListener('resize', size);
  function n(x, y, t) { return Math.sin(x * 0.011 + t * 0.21) * Math.cos(y * 0.013 - t * 0.17) + Math.sin((x + y) * 0.006 + t * 0.11); }
  function draw(ts) {
    const t = ts / 1000;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.fillStyle = getDark && getDark() ? 'rgba(240,238,230,.5)' : 'rgba(17,17,17,.42)';
    for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) {
      const v = n(x, y, t);
      if (v < -0.2) continue;
      const r = 0.5 + Math.max(0, v) * 0.55;
      c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
    }
    c.fillStyle = '#FF8C00';
    [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 2.4, 0, 6.283); c.fill(); });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

// практика: пять фаз, время от сервера
const PTEXT = {
  look: { name: 'смотреть', t: [[0, 'посмотри на общую страницу, как она есть сейчас', 'ничего не меняй. просто веди взгляд сверху вниз'], [0.5, 'заметь, где взгляд задерживается', 'цвет, слово, пустое место – что зовёт']] },
  one: { name: 'одно действие', t: [[0, 'выбери одну вещь, которую хочешь поменять', 'в своей панели: цвет, шрифт, форма, знак'], [0.5, 'одно действие. и руки в сторону', 'таймер покажет, когда можно снова']] },
  pause: { name: 'пауза', t: [[0, 'смотри, что стало от твоего шага', 'твоё изменение и чужие ложатся вместе'], [0.5, 'что ты почувствовал, когда увидел своё', 'и когда кто-то поменял это следом']] },
  two: { name: 'второе действие', t: [[0, 'второе действие – с учётом чужих', 'поддержи то, что складывается, или сдвинь'], [0.6, 'одно действие. и снова смотри', 'лента внизу – кто что поменял']] },
  back: { name: 'возврат', t: [[0, 'что сейчас с твоим вниманием?', 'одно слово – в чат'], [0.6, 'страница осталась такой, какой мы её сделали', 'ведущий фиксирует версию']] },
};
function practiceAt(state, offset) {
  const p = state.practice;
  if (!p) return null;
  const el = (Date.now() / 1000 + offset) - p.start;
  let acc = 0;
  const total = state.phases.reduce((s, x) => s + x[1], 0);
  for (let i = 0; i < state.phases.length; i++) {
    const [id, d] = state.phases[i];
    if (el < acc + d) {
      const f = (el - acc) / d;
      const tx = PTEXT[id].t.filter(x => x[0] <= f).pop();
      return { i, id, f, el, total, main: tx[1], hint: tx[2] };
    }
    acc += d;
  }
  return { i: state.phases.length, id: 'done', f: 1, el, total, main: '{ практика окончена }', hint: 'страница остаётся открытой' };
}
function railHTML(state, pr) {
  return state.phases.map(([id, d], i) => {
    const cls = !pr ? '' : i < pr.i ? 'done' : i === pr.i ? 'on' : '';
    const fill = pr && i === pr.i ? Math.round(pr.f * 100) : (pr && i < pr.i ? 100 : 0);
    return `<div class="seg ${cls}" style="flex:${d}"><i style="width:${fill}%"></i><span>${PTEXT[id].name}</span></div>`;
  }).join('');
}
function fmt(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
let _ac;
function bell() {
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = _ac.currentTime;
    [528, 792, 1056].forEach((f, k) => {
      const o = _ac.createOscillator(), g = _ac.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 / (k + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(g).connect(_ac.destination); o.start(t); o.stop(t + 3.3);
    });
  } catch (e) {}
}
const SITE_NAMES = { cover: '1 обложка', three: '2 три вопроса', map: '3 пять блоков вечера', practice: '4 практика', layer4: '5 харнес · слой 4', ipad: '6 iPad как система', homework: '7 домашка' };
Object.assign(NAMES.token, { layout: 'раскладка', title: 'текст заголовка', lead: 'подпись' });
NAMES.font = Object.assign({ jetbrains: 'JetBrains Mono', sourcecode: 'Source Code Pro' }, NAMES.font);
NAMES.layout = { stack: 'столбик', grid: 'сетка', split: 'две колонки', band: 'тёмная полоса' };
function partName(a) { return a.scope === 'all' ? (a.art === 'site' ? 'весь сайт' : 'вся дека') : (a.art === 'site' ? 'сайт · ' + SITE_NAMES[a.scope] : 'дека · ' + NAMES.slide[a.scope]); }
function changeText(tok, v) {
  if (tok === 'accent' || tok === 'bg') return `<i class="sw" style="background:${esc(v)}"></i>${esc(v)}`;
  if (tok === 'title' || tok === 'lead') return '«' + esc(v) + '»';
  return esc(valueName(tok, v));
}
function changesLine(a) { return Object.entries(a.changes || {}).map(([k, v]) => `${NAMES.token[k] || k} → ${changeText(k, v)}`).join(', '); }
function feedLine(a) {
  const tm = new Date(a.t * 1000).toTimeString().slice(0, 5);
  return `<span class="tm">${tm}</span> <b>${esc(a.name)}</b>${a.via === 'agent' ? ' <span class="ag">через агента</span>' : ''} · ${partName(a)} · ${changesLine(a)}${a.reverted ? ' <em>откат</em>' : ''}`;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// живое состояние: SSE, при обрыве – опрос раз в 2 с
function live(onState) {
  let es, poll, last = -1;
  function got(s) { if (s.rev !== last || true) { last = s.rev; onState(s); } }
  function startPoll() {
    if (poll) return;
    poll = setInterval(() => fetch('/api/state').then(r => r.json()).then(got).catch(() => {}), 2000);
  }
  try {
    es = new EventSource('/api/stream');
    es.onmessage = e => { if (poll) { clearInterval(poll); poll = null; } got(JSON.parse(e.data)); };
    es.onerror = () => startPoll();
  } catch (e) { startPoll(); }
  fetch('/api/state').then(r => r.json()).then(got).catch(startPoll);
}

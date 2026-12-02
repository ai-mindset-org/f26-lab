// общий сайт воркшопа W4: семь блоков, у каждого раскладка и токены из дизайн-системы лаб-сайтов
const SITE = {
  cover: { tag: 'F26 · W4 · воркшоп · пользоваться', title: 'как сделать вещь, которой ты будешь пользоваться', lead: 'пн 30.11 · 18:00–20:00 Лиссабон · 19:00–21:00 CET. Ведут Алекс Поваляев и Анка Ставенски.',
    items: [['Алекс', 'как это устроено'], ['Анка', 'почему хочется открыть'], ['вечер', '120 минут, пять блоков и живой показ']] },
  three: { tag: 'три вопроса · один пример на весь вечер', title: 'что строить · какую форму дать · проверить в жизни', lead: 'пример вечера: что мне сегодня сделать первым? на нём проходим все блоки',
    items: [['1 · выбрать', 'один вопрос, на который правда нужен ответ'], ['2 · придать форму', 'отчёт, сообщение, экран, кнопка, иконка'], ['3 · проверить', 'открывает ли человек сам и может ли решить']] },
  map: { tag: 'карта вечера · блоки можно переставлять', title: 'пять блоков и один живой показ', lead: 'каждый блок отдельный, его можно взять с собой',
    items: [['18:08 · что строить', 'своя рамка, слой 4 харнеса'], ['18:25 · форма и место', 'отчёт, бот, Raycast, Chrome, иконка'], ['18:47 · правка поверх', 'дека, сайт, правим вместе'], ['19:10 · одно место', 'данные и вид из одного места'], ['19:22 · почему хочется открыть', 'вид, повод, письмо себе']] },
  practice: { tag: 'практика · 6 минут · руками', title: 'добавь своему экрану режим правки', lead: 'по клавише E тексты становятся редактируемыми, правка лежит рядом со страницей, исходник не меняется',
    items: [['поменял', 'слово на своей странице'], ['перезагрузил', 'слово осталось'], ['проверил', 'исходник прежний, правку видно и можно откатить']] },
  layer4: { tag: 'блок 1 · self-harness · слой 4 «пользоваться»', title: 'пять шагов от желания к инструменту', lead: 'каждый шаг – файл в папке, стиль лежит в одном месте',
    items: [['чего хочу', 'один вопрос'], ['куда уходит время', 'календарь и заметки за неделю'], ['своя рамка', 'срочно, важно и сферы'], ['форма и место', 'там, где проходит день'], ['свой вид', 'визитка и мини-презентация']] },
  ipad: { tag: '18:43 · 3 минуты · ведёт агент', title: 'iPad как система', lead: 'каждый экран – мини-приложение на сервере, доступ по ссылке, можно поставить иконкой',
    items: [['техничка', 'карта моих сервисов'], ['моя система', 'день и задачи'], ['борт синков', 'что решили вместе'], ['Верстак', 'эта дека и её правки']] },
  homework: { tag: 'домашка · показ 07.12', title: 'одна форма, которую ты ещё не делал', lead: 'там, где ты проводишь больше всего времени',
    items: [['сделать', 'расширение Chrome, Raycast, иконку на телефоне или бота'], ['поставить', 'письмо себе через неделю: ты сам открывал?'], ['принести', 'одну минуту показа: вопрос, форма, место']] },
};
const SITE_FONTS = {
  jetbrains: "'JetBrains Mono', ui-monospace, monospace",
  sourcecode: "'Source Code Pro', ui-monospace, monospace",
  grotesk: "'Helvetica Neue', Helvetica, Arial, system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
};
const SITE_SIZE = { s: 30, m: 42, l: 56, xl: 74 };
function siteVars(site, id) {
  const t = Object.assign({}, site.all, site.slides[id] || {});
  const dark = isDark(t.bg);
  const st = [`--acc:${t.accent}`, `--bg:${t.bg}`, `--ink:${dark ? '#f2f3f3' : '#1d2125'}`, `--dim:${dark ? '#c4c8cb' : '#3a3f44'}`,
    `--line:${dark ? '#4a5056' : '#d7d9da'}`, `--font:${SITE_FONTS[t.font] || SITE_FONTS.jetbrains}`,
    `--hs:${SITE_SIZE[t.size] || 42}px`, `--k:${DENS[t.density] || 1}`].join(';');
  return { t, st };
}
function renderSite(root, site) {
  const ids = Object.keys(SITE);
  if (!root.dataset.built) {
    root.innerHTML = ids.map((id, i) => `<section class="blk" data-id="${id}"><div class="blk__in">
      <div class="blk__head"><span class="blk__n">${String(i + 1).padStart(2, '0')}</span><span class="blk__tag">${esc(SITE[id].tag)}</span></div>
      <div class="blk__main"><h2 class="blk__title"></h2><p class="blk__lead"></p></div>
      <div class="blk__items">${SITE[id].items.map(([k, v]) => `<div class="it"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>
    </div><div class="blk__who"></div></section>`).join('');
    root.dataset.built = '1';
  }
  ids.forEach(id => {
    const el = root.querySelector(`[data-id="${id}"]`);
    const { t, st } = siteVars(site, id);
    if (el.getAttribute('style') !== st) el.setAttribute('style', st);
    el.dataset.layout = t.layout;
    el.querySelector('.blk__title').textContent = t.title || SITE[id].title;
    el.querySelector('.blk__lead').textContent = t.lead || SITE[id].lead;
  });
}

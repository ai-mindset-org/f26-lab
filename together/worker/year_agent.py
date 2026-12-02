#!/usr/bin/env python3
"""Исполнитель серверного агента для сайта итогов года (живёт на VM105).

Берёт одну задачу из очереди на VM120, зовёт `claude -p` лёгкой моделью без инструментов, один ход,
возвращает только JSON с полями блока. Проверку полей делает сервер тем же валидатором.

    DECK_URL=https://deck-together.lab.aimindset.org DECK_WORKER_KEY_FILE=~/.config/deck-together/worker.key \
      python3 -B year_agent.py [--model haiku] [--once]
"""
import argparse, json, os, pathlib, re, subprocess, sys, time, urllib.request

BLOCK_HINT = {
    'hero': 'первый экран мини-лабы «мой 2026 {итоги}», 19–28 декабря 2026',
    'advent': 'адвент: окошко в день до Нового года, из фото, календаря, заметок',
    'meetings': 'знакомство и три встречи в Zoom: лента года, радар, Demo Day и карточка 2027',
    'how': 'как устроено: собрать, восстановить, показать',
    'conf': 'конференция 15 декабря: как изменилась жизнь с AI за 2026',
    'card': 'карточка 2027: слово года и один живой вопрос',
    'join': 'ведут Алекс и Анка',
}


def req(url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json', 'User-Agent': 'deck-together-worker'})
    with urllib.request.urlopen(r, timeout=20) as f:
        return json.loads(f.read())


def prompt(job):
    t, lim = job['tokens'], job['limits']
    return f"""Ты переделываешь один блок сайта мини-лабы AI Mindset «мой 2026 {{итоги}}» – подведение итогов года.
Блок: {job['block']} – {BLOCK_HINT.get(job['block'], '')}.
Сейчас: {json.dumps(job['current'], ensure_ascii=False)}
Просьба участника: «{job['ask']}»

Верни ТОЛЬКО один JSON-объект, без пояснений и без markdown. Разрешённые поля (от 1 до 5, не больше):
- "title": строка до {lim['title']} знаков, по-русски, строчными, простыми словами
- "lead": строка до {lim['lead']} знаков
- "variant": одно из {t['variant']} (a – карточки, b – две колонки, c – тёмная полоса)
- "accent": одно из {t['accent']}
- "bg": одно из {t['bg']}
- "font": одно из {t['font']}
- "size": одно из {t['size']}
- "density": одно из {t['density']}
Без HTML, без CSS, без цен, без имён людей кроме Алекса и Анки. Только короткое тире «–».
Пример: {{"variant":"b","title":"год на одной странице","lead":"по окошку в день – и декабрь собран"}}"""


def run_claude(text, model, tries=2):
    for i in range(tries):
        try:
            out = _run(text, model)
            if out:
                return out
        except Exception as e:
            err = e
    raise ValueError('модель не вернула поля блока')


def _run(text, model):
    r = subprocess.run(['claude', '-p', text, '--model', model, '--tools', '', '--output-format', 'text'],
                       capture_output=True, text=True, timeout=110, stdin=subprocess.DEVNULL)
    print('raw', r.stdout.strip()[:300], flush=True)
    m = re.search(r'\{.*\}', r.stdout, re.S)
    if not m:
        raise ValueError('модель не вернула JSON')
    out = json.loads(m.group(0))
    order = ['variant', 'title', 'lead', 'accent', 'bg', 'size', 'font', 'density']
    picked = [k for k in order if k in out and isinstance(out[k], str)][:6]
    return {k: out[k] for k in picked}  # сервер принимает до 6 полей



def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', default='haiku')
    ap.add_argument('--once', action='store_true')
    a = ap.parse_args()
    base = os.environ.get('DECK_URL', 'https://deck-together.lab.aimindset.org').rstrip('/')
    key = pathlib.Path(os.path.expanduser(os.environ.get('DECK_WORKER_KEY_FILE', '~/.config/deck-together/worker.key'))).read_text().strip()
    print('year-agent worker', base, a.model, flush=True)
    while True:
        try:
            job = req(f'{base}/api/worker/{key}/next').get('job')
        except Exception as e:
            print('next failed', e, flush=True)
            time.sleep(5)
            continue
        if not job:
            if a.once:
                return
            time.sleep(2)
            continue
        t0 = time.time()
        try:
            ch = run_claude(prompt(job), a.model)
            res = req(f'{base}/api/worker/{key}/done', {'id': job['id'], 'changes': ch})
        except Exception as e:
            res = req(f'{base}/api/worker/{key}/done', {'id': job['id'], 'error': str(e)[:100]})
        print(f"job {job['id']} {job['block']} {time.time() - t0:.1f}s {json.dumps(res, ensure_ascii=False)[:200]}", flush=True)
        if a.once:
            return


if __name__ == '__main__':
    sys.exit(main())

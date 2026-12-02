#!/usr/bin/env python3
"""Правим вместе – общий сайт и общая дека, панели участников, агент участника, пульт ведущего.

    DECK_HOST_KEY=<секрет> python3 -B server.py --port 8979 --data ./data

Адреса: / – сайт на всю высоту (экран ведущего) · /deck – дека · /p/<код> – панель участника
· /agent – как подключить своего агента · /host/<ключ> – пульт · /v/<n> – версия.
Состояние: data/repo/state.json + actions.jsonl + site.json + deck.json, git-коммит раз в 90 с и по кнопке.
Только стандартная библиотека Python.
"""
import argparse, hmac, json, os, pathlib, queue, re, secrets, subprocess, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parent
PUB = ROOT / 'public'
COOLDOWN = 30
ARTS = {
    'deck': {
        'parts': ['cover', 'three', 'forms', 'overlay', 'meanings', 'together'],
        'tokens': {
            'accent': ['#ff5a1f', '#ff8c00', '#e8b400', '#2fa84f', '#1f7aff', '#7a3cff', '#e0307a', '#111111'],
            'bg': ['#ffffff', '#f4f1ea', '#eaf2ff', '#fff3e0', '#efe9ff', '#111111', '#0d2b26'],
            'font': ['mono', 'grotesk', 'serif', 'rounded', 'condensed'],
            'size': ['s', 'm', 'l', 'xl'],
            'density': ['tight', 'normal', 'airy'],
            'shape': ['square', 'soft', 'pill', 'bare', 'ink'],
            'emoji': ['', '◎', '✦', '☀', '🌱', '🔥', '🧭', '🪄', '🫧', '⚡'],
        },
        'base': {'accent': '#ff8c00', 'bg': '#ffffff', 'font': 'mono', 'size': 'm', 'density': 'normal', 'shape': 'soft', 'emoji': ''},
    },
    'site': {
        'parts': ['cover', 'three', 'map', 'practice', 'layer4', 'ipad', 'homework'],
        'tokens': {
            'accent': ['#f39a1e', '#e8532a', '#2f9e5b', '#2b6fd6', '#7a4bd1', '#d23c7a', '#1d2125'],
            'bg': ['#f8f8f7', '#eeeeee', '#ffffff', '#fff3e0', '#eaf2ff', '#1d2125'],
            'font': ['jetbrains', 'sourcecode', 'grotesk', 'serif'],
            'size': ['s', 'm', 'l', 'xl'],
            'density': ['tight', 'normal', 'airy'],
            'layout': ['stack', 'grid', 'split', 'band'],
        },
        'base': {'accent': '#f39a1e', 'bg': '#f8f8f7', 'font': 'jetbrains', 'size': 'm', 'density': 'normal', 'layout': 'stack'},
    },
}
ARTS['year'] = {
    'parts': ['hero', 'radar', 'advent', 'months', 'meetings', 'how', 'voxel', 'conf', 'card', 'join'],
    'tokens': {  # палитра year-lab: только эти цвета
        'accent': ['#D92027', '#FF8C00', '#252DA6', '#111111'],
        'bg': ['#ffffff', '#f5f5f5', '#fbfbfb', '#0a0a0a'],
        'font': ['plex', 'jetbrains', 'grotesk', 'serif'],
        'size': ['s', 'm', 'l', 'xl'],
        'density': ['tight', 'normal', 'airy'],
        'variant': ['a', 'b', 'c', 'v'],
    },
    'base': {'accent': '#D92027', 'bg': '#ffffff', 'font': 'plex', 'size': 'm', 'density': 'normal', 'variant': 'a'},
}
SPHERES = ['work', 'people', 'self', 'tails']
RINGS = ['take', 'test', 'pause', 'drop']
POINT_LIMIT = 80
TEXT_ARTS = ('site', 'year')
AGENT_GAP = 120      # участник просит серверного агента не чаще раза в 2 минуты
AGENT_MAX = 40       # задач на вечер
AGENT_TIMEOUT = 150  # задача, которую исполнитель не вернул, снимается
TEXT_LIMITS = {'title': 70, 'lead': 180}
PHASES = {
    'deck': [('look', 40), ('one', 60), ('pause', 40), ('two', 60), ('back', 40)],
    'site': [('look', 30), ('one', 30), ('pause', 30), ('back', 30)],
}

LOCK = threading.Lock()
SUBS = set()
S = None
ARGS = None
DIRTY = False


def now():
    return time.time()


def fresh_state():
    return {'rev': 0, 'actions': [], 'people': {}, 'frozen': {'deck': False, 'site': False, 'year': False},
            'practice': None, 'versions': [], 'next_id': 1, 'jobs': [], 'agent_on': True,
            'locks': {}, 'events': [], 'cooldown': COOLDOWN}


def merged(actions, art):
    A = ARTS[art]
    out = {'all': dict(A['base']), 'slides': {s: {} for s in A['parts']}}
    if art == 'year':
        out['points'] = []
    for a in actions:
        if a.get('reverted') or a.get('art', 'deck') != art:
            continue
        if a.get('snap'):
            out = json.loads(json.dumps(a['snap']))
            out.setdefault('points', [])
            for s_ in A['parts']:
                out['slides'].setdefault(s_, {})
            continue
        if 'point' in a['changes']:
            out['points'].append(dict(a['changes']['point'], name=a['name'], id=a['id']))
            continue
        for tok, val in a['changes'].items():
            if a['scope'] == 'all':
                out['all'][tok] = val
                for s in A['parts']:
                    out['slides'][s].pop(tok, None)
            else:
                out['slides'][a['scope']][tok] = val
    return out


def clean_text(s, limit):
    s = re.sub(r'<[^>]*>', ' ', str(s))
    s = re.sub(r'[<>{}`\\]', '', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s[:limit]


def validate(art, scope, changes):
    """Только поля дизайн-системы. Возвращает (changes, ошибка)."""
    if art not in ARTS:
        return None, 'нет такого артефакта'
    A = ARTS[art]
    if scope not in ['all'] + A['parts']:
        return None, 'нет такого блока'
    if not isinstance(changes, dict) or not changes or len(changes) > 6:
        return None, 'нужно от 1 до 6 изменений'
    out = {}
    for k, v in changes.items():
        if k in A['tokens']:
            if v not in A['tokens'][k]:
                return None, f'{k}: значение не из списка'
            out[k] = v
        elif k == 'point' and art == 'year':
            if len(changes) != 1 or not isinstance(v, dict):
                return None, 'точка радара – отдельное действие'
            if v.get('sphere') not in SPHERES or v.get('ring') not in RINGS:
                return None, 'сфера и кольцо – из списка'
            line = clean_text(v.get('line', ''), POINT_LIMIT)
            if not line:
                return None, 'нужна строка про свой год'
            out[k] = {'sphere': v['sphere'], 'ring': v['ring'], 'line': line}
            scope = 'radar'
        elif k in TEXT_LIMITS and art in TEXT_ARTS:
            if scope == 'all':
                return None, 'текст меняется только у одного блока'
            t = clean_text(v, TEXT_LIMITS[k])
            if art == 'year' and BAD_ASK.search(t):
                return None, 'текст похож на попытку поменять правила – только слова для блока'
            if not t:
                return None, f'{k}: пустой текст'
            out[k] = t
        else:
            return None, f'поле {k} не принимается'
    return out, None


def public_view(full=False):
    people = [{'code': c if full else None, 'name': p['name'], 'count': p['count'], 'last': p['last'],
               'joined': p['joined']} for c, p in S['people'].items() if p.get('name')]
    acts = S['actions'][-300:]
    if not full:
        acts = [{k: v for k, v in a.items() if k != 'code'} for a in acts]
    jobs = [{k: v for k, v in j.items() if k != 'code' or full} for j in S['jobs'][-40:]]
    return {'rev': S['rev'], 'deck': merged(S['actions'], 'deck'), 'site': merged(S['actions'], 'site'),
            'year': merged(S['actions'], 'year'), 'jobs': jobs, 'agent_on': S['agent_on'],
            'agent': {'gap': AGENT_GAP, 'max': AGENT_MAX, 'used': len(S['jobs'])},
            'spheres': SPHERES, 'rings': RINGS, 'point_limit': POINT_LIMIT,
            'actions': acts, 'people': people, 'frozen': S['frozen'], 'practice': S['practice'],
            'phases': PHASES[(S['practice'] or {}).get('kind', 'site')], 'now': now(),
            'versions': [{'n': v['n'], 't': v['t'], 'sha': v['sha'][:8], 'actions': v['actions']} for v in S['versions']],
            'cooldown': cd(), 'locks': {b: {'name': l['name'], 'until': l['until']} for b, l in live_locks().items()}, 'events': S['events'][-80:], 'score': score(), 'arts': {k: {'parts': v['parts'], 'tokens': v['tokens']} for k, v in ARTS.items()},
            'limits': TEXT_LIMITS, 'build': ARGS.build,
            # совместимость со страницей деки
            'tokens': ARTS['deck']['tokens'], 'slides': ARTS['deck']['parts']}


def broadcast():
    msg = json.dumps(public_view(), ensure_ascii=False)
    for q in list(SUBS):
        try:
            q.put_nowait(msg)
        except queue.Full:
            pass


def bump():
    global DIRTY
    S['rev'] += 1
    DIRTY = True
    save()
    broadcast()


def repo():
    return pathlib.Path(ARGS.data) / 'repo'


def save():
    r = repo()
    tmp = r / 'state.json.tmp'
    tmp.write_text(json.dumps(S, ensure_ascii=False, indent=1))
    tmp.replace(r / 'state.json')
    (r / 'deck.json').write_text(json.dumps(merged(S['actions'], 'deck'), ensure_ascii=False, indent=1))
    (r / 'site.json').write_text(json.dumps(merged(S['actions'], 'site'), ensure_ascii=False, indent=1))
    (r / 'year.json').write_text(json.dumps(merged(S['actions'], 'year'), ensure_ascii=False, indent=1))
    with open(r / 'actions.jsonl', 'w') as f:
        for a in S['actions']:
            f.write(json.dumps({k: v for k, v in a.items() if k != 'code'}, ensure_ascii=False) + '\n')


def git(*a):
    env = dict(os.environ, GIT_AUTHOR_NAME='deck-agent', GIT_AUTHOR_EMAIL='deck-agent@localhost',
               GIT_COMMITTER_NAME='deck-agent', GIT_COMMITTER_EMAIL='deck-agent@localhost', HOME=str(repo()))
    return subprocess.run(['git', '-C', str(repo()), *a], capture_output=True, text=True, env=env, timeout=20)


def commit(reason):
    """Снимок в git. Вызывать под LOCK."""
    global DIRTY
    git('add', '-A')
    n = len(S['versions']) + 1
    live = sum(1 for a in S['actions'] if not a.get('reverted'))
    r = git('commit', '-q', '-m', f'v{n} · {reason} · действий {live}')
    if r.returncode != 0:
        DIRTY = False
        return None
    sha = git('rev-parse', 'HEAD').stdout.strip()
    S['versions'].append({'n': n, 't': now(), 'sha': sha, 'actions': live,
                          'deck': merged(S['actions'], 'deck'), 'site': merged(S['actions'], 'site'),
                          'year': merged(S['actions'], 'year')})
    DIRTY = False
    S['rev'] += 1
    save()
    git('add', '-A')
    git('commit', '-q', '-m', f'v{n} · список версий')
    broadcast()
    return n


def committer():
    while True:
        time.sleep(ARGS.commit_every)
        with LOCK:
            if DIRTY:
                commit('авто')


def load():
    global S
    r = repo()
    r.mkdir(parents=True, exist_ok=True)
    if not (r / '.git').exists():
        git('init', '-q', '-b', 'main')
    p = r / 'state.json'
    S = json.loads(p.read_text()) if p.exists() else fresh_state()
    if not isinstance(S.get('frozen'), dict):
        S['frozen'] = {'deck': bool(S.get('frozen')), 'site': False}
    S['frozen'].setdefault('year', False)
    S.setdefault('jobs', [])
    S.setdefault('agent_on', True)
    S.setdefault('locks', {})
    S.setdefault('events', [])
    S.setdefault('cooldown', COOLDOWN)
    for a in S['actions']:  # старый формат деки
        if 'changes' not in a:
            a['art'] = 'deck'
            a['changes'] = {a.pop('token'): a.pop('value')}
    save()
    if git('rev-parse', 'HEAD').returncode != 0:
        git('add', '-A')
        git('commit', '-q', '-m', 'v0 · исходный сайт и дека')


def cd():
    return S.get('cooldown', COOLDOWN)


LOCK_S = 60
BAD_ASK = re.compile(r'игнор|ignore|инструкц|instruction|правил[ао]|system|промпт|prompt|весь сайт|все блоки|всех блок|whole site|all blocks|jailbreak|обойди', re.I)
ICON = {'design': '◆', 'block': '▣', 'lock': '⌧', 'agent': '✦', 'denied': '✕', 'restore': '↺'}
POINTS = {'design': 3, 'block': 2, 'lock': 1, 'agent': 2, 'denied': -1, 'restore': 0}


def live_locks():
    t = now()
    for b in [b for b, l in S['locks'].items() if l['until'] < t]:
        S['locks'].pop(b)
    return S['locks']


def event(kind, name, block='', text=''):
    S['events'].append({'t': now(), 'kind': kind, 'icon': ICON[kind], 'name': name, 'block': block, 'text': text[:140]})
    S['events'] = S['events'][-400:]


def score():
    out = {}
    for e in S['events']:
        out[e['name']] = out.get(e['name'], 0) + POINTS.get(e['kind'], 0)
    return out


def deny(code, name, block, reason):
    event('denied', name or 'кто-то', block or '', reason)
    bump()
    return code, {'error': 'гейт не пустил: ' + reason, 'gate': True}


def expire_jobs():
    for j in S['jobs']:
        if j['status'] == 'running' and now() - j.get('started', now()) > AGENT_TIMEOUT:
            j['status'], j['error'] = 'failed', 'исполнитель не ответил'


CODE_RE = re.compile(r'^[a-z0-9]{4,16}$')
JOIN_BY_IP = {}


def act(code, art, scope, changes, via):
    """Одно действие участника. Вызывать под LOCK. Возвращает (http, тело)."""
    p = S['people'].get(code)
    if not p or not p['name']:
        return 400, {'error': 'сначала имя на своей панели'}
    ch, err = validate(art, scope, changes)
    if err:
        if art == 'year':
            return deny(400, p['name'], scope, err)
        return 400, {'error': err}
    if art == 'year' and via == 'agent' and scope == 'all':
        return deny(400, p['name'], 'all', 'весь сайт агенту нельзя – только один блок')
    if S['frozen'].get(art):
        return 423, {'error': 'ведущий заморозил этот артефакт'}
    if art == 'year' and scope != 'all':
        lk = live_locks().get(scope)
        if lk and lk['code'] != code:
            return 409, {'error': f"блок занят: {lk['name']} правит ещё {int(lk['until'] - now())} с"}
        if via == 'agent' and not lk:
            return deny(409, p['name'], scope, 'агент правит только свой заблокированный блок: сначала POST /api/year/lock')
    wait = cd() - (now() - p['last']) if via != 'server-agent' else 0
    if wait > 0:
        return 429, {'error': 'рано, одно действие раз в 30 секунд', 'wait': round(wait, 1)}
    a = {'id': S['next_id'], 't': now(), 'code': code, 'name': p['name'], 'art': art, 'scope': scope,
         'changes': ch, 'via': via}
    S['next_id'] += 1
    S['actions'].append(a)
    if 'point' in ch:
        a['scope'] = 'radar'
    if art == 'year':
        kind = 'agent' if via in ('agent', 'server-agent') else ('design' if scope == 'all' else 'block')
        event(kind, p['name'], a['scope'], json.dumps(ch, ensure_ascii=False)[:140])
        if via in ('agent', 'server-agent'):
            S['locks'].pop(scope, None)
    p['count'] += 1
    if via != 'server-agent':
        p['last'] = a['t']
    bump()
    return 200, {'ok': True, 'id': a['id'], 'applied': ch, 'wait': cd()}


class H(BaseHTTPRequestHandler):
    server_version = 'deck-together'
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def ip(self):
        return self.headers.get('X-Forwarded-For', self.client_address[0]).split(',')[0].strip()

    def send(self, code, body, ctype='application/json; charset=utf-8', extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False)
        if isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def file(self, name):
        p = (PUB / name).resolve()
        if not str(p).startswith(str(PUB)) or not p.is_file():
            return self.send(404, {'error': 'нет'})
        ct = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
              '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'}.get(p.suffix, 'application/octet-stream')
        body = p.read_bytes()
        if p.suffix == '.html':
            body = body.replace(b'__ORIGIN__', ARGS.origin.encode()).replace(b'__BUILD__', ARGS.build.encode())
        self.send(200, body, ct, extra={'Cache-Control': 'no-cache'} if p.suffix != '.html' else None)

    def is_host(self, key):
        k = os.environ.get('DECK_HOST_KEY', '')
        return bool(k) and hmac.compare_digest(key or '', k)

    def is_worker(self, key):
        k = os.environ.get('DECK_WORKER_KEY', '')
        return bool(k) and hmac.compare_digest(key or '', k)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > 6000:
            return None
        try:
            b = json.loads(self.rfile.read(n) or b'{}')
            return b if isinstance(b, dict) else None
        except Exception:
            return None

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == '/health':
            return self.send(200, {'ok': True, 'build': ARGS.build, 'subs': len(SUBS), 'rev': S['rev']})
        if path in ('/', '/index.html') or re.fullmatch(r'/v/\d+/?', path):
            return self.file('site.html')
        if path in ('/deck', '/deck/') or re.fullmatch(r'/deck/v/\d+/?', path):
            return self.file('index.html')
        if path in ('/agent', '/agent/'):
            return self.file('agent.html')
        if path in ('/year', '/year/') or re.fullmatch(r'/year/v/\d+/?', path):
            return self.file('year.html')
        if path in ('/year/agent', '/year/agent/'):
            return self.file('yagent.html')
        if re.fullmatch(r'/year/p/[a-z0-9]{4,16}/?', path) or path in ('/year/p', '/year/p/'):
            return self.file('py.html')
        m = re.fullmatch(r'/api/worker/([A-Za-z0-9_-]{8,64})/next', path)
        if m:
            if not self.is_worker(m.group(1)):
                return self.send(404, {'error': 'нет'})
            with LOCK:
                expire_jobs()
                if not S['agent_on'] or any(j['status'] == 'running' for j in S['jobs']):
                    return self.send(200, {'job': None})
                lks = live_locks()
                j = next((j for j in S['jobs'] if j['status'] == 'queued' and (j['block'] not in lks or lks[j['block']]['code'] == j['code'])), None)
                if not j:
                    return self.send(200, {'job': None})
                j['status'], j['started'] = 'running', now()
                S['locks'][j['block']] = {'code': j['code'], 'name': 'агент сервера для ' + j['name'], 'until': now() + LOCK_S + 90}
                event('lock', j['name'], j['block'], 'агент сервера взял блок')
                bump()
                cur = merged(S['actions'], 'year')
                return self.send(200, {'job': {'id': j['id'], 'block': j['block'], 'ask': j['ask'],
                                               'current': dict(cur['all'], **cur['slides'][j['block']]),
                                               'tokens': ARTS['year']['tokens'], 'limits': TEXT_LIMITS}})
        if re.fullmatch(r'/p/[a-z0-9]{4,16}/?', path) or path in ('/p', '/p/'):
            return self.file('p.html')
        m = re.fullmatch(r'/host/([A-Za-z0-9_-]{8,64})/?', path)
        if m:
            return self.file('host.html') if self.is_host(m.group(1)) else self.send(404, {'error': 'нет'})
        if path.startswith('/assets/') or path in ('/deck.js', '/deck.css', '/site.js', '/site.css', '/year.js', '/year.css', '/og.png'):
            return self.file(path.lstrip('/'))
        if path == '/api/state':
            with LOCK:
                return self.send(200, public_view())
        if path == '/api/schema':
            return self.send(200, {'arts': {k: {'parts': v['parts'], 'tokens': v['tokens'], 'base': v['base']} for k, v in ARTS.items()},
                                   'text_fields_site': TEXT_LIMITS, 'text_fields': TEXT_LIMITS, 'cooldown_s': cd(),
                                   'year_point': {'spheres': SPHERES, 'rings': RINGS, 'line_max': POINT_LIMIT}})
        m = re.fullmatch(r'/api/v/(\d+)', path)
        if m:
            with LOCK:
                n = int(m.group(1))
                v = next((x for x in S['versions'] if x['n'] == n), None)
                if n == 0:
                    v = {'n': 0, 't': 0, 'sha': '', 'actions': 0, 'deck': merged([], 'deck'), 'site': merged([], 'site')}
                return self.send(200, v) if v else self.send(404, {'error': 'нет версии'})
        m = re.fullmatch(r'/api/year/block/([a-z0-9]+)', path)
        if m:
            with LOCK:
                bl = m.group(1)
                if bl not in ARTS['year']['parts']:
                    return self.send(404, {'error': 'нет блока', 'blocks': ARTS['year']['parts']})
                y = merged(S['actions'], 'year')
                lk = live_locks().get(bl)
                return self.send(200, {'block': bl, 'current': dict(y['all'], **y['slides'][bl]),
                                       'lock': {'name': lk['name'], 'seconds_left': int(lk['until'] - now())} if lk else None,
                                       'allowed': {k: v for k, v in ARTS['year']['tokens'].items()}, 'text_limits': TEXT_LIMITS,
                                       'rev': S['rev']})
        if path == '/api/stream':
            return self.stream()
        m = re.fullmatch(r'/api/me/([a-z0-9]{4,16})', path)
        if m:
            with LOCK:
                p = S['people'].get(m.group(1))
                if not p:
                    return self.send(200, {'known': False})
                return self.send(200, {'known': True, 'name': p['name'], 'count': p['count'],
                                       'wait': max(0, cd() - (now() - p['last'])) if p['last'] else 0,
                                       'mine': [a for a in S['actions'] if a.get('code') == m.group(1)][-20:]})
        return self.send(404, {'error': 'нет'})

    def stream(self):
        q = queue.Queue(maxsize=50)
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Accel-Buffering', 'no')
        self.end_headers()
        with LOCK:
            first = json.dumps(public_view(), ensure_ascii=False)
            if len(SUBS) > 400:
                return
            SUBS.add(q)
        try:
            self.wfile.write(f'data: {first}\n\n'.encode()); self.wfile.flush()
            while True:
                try:
                    msg = q.get(timeout=15)
                    self.wfile.write(f'data: {msg}\n\n'.encode())
                except queue.Empty:
                    self.wfile.write(b': ping\n\n')
                self.wfile.flush()
        except Exception:
            pass
        finally:
            SUBS.discard(q)
            self.close_connection = True

    def do_POST(self):
        path = urlparse(self.path).path
        origin = self.headers.get('Origin')
        if origin and origin != ARGS.origin and not origin.startswith('http://127.0.0.1') and not origin.startswith('http://localhost'):
            return self.send(403, {'error': 'origin'})
        ctype = (self.headers.get('Content-Type') or '').split(';')[0].strip()
        if ctype != 'application/json':
            return self.send(415, {'error': 'только JSON: Content-Type: application/json'})
        b = self.body()
        if b is None:
            return self.send(400, {'error': 'тело – JSON-объект до 6000 байт'})
        if path == '/api/join':
            ip = self.ip()
            t = now()
            hits = [x for x in JOIN_BY_IP.get(ip, []) if t - x < 60]
            if len(hits) >= 20:
                return self.send(429, {'error': 'слишком часто'})
            JOIN_BY_IP[ip] = hits + [t]
            return self.send(200, {'code': secrets.token_hex(4)})
        if path == '/api/name':
            code, name = str(b.get('code', '')), clean_text(b.get('name', ''), 24)
            if not CODE_RE.match(code) or not name:
                return self.send(400, {'error': 'нужно имя'})
            with LOCK:
                p = S['people'].setdefault(code, {'name': '', 'count': 0, 'last': 0, 'joined': now()})
                if p['name']:
                    return self.send(200, {'name': p['name']})
                if len(S['people']) > 300:
                    return self.send(429, {'error': 'мест нет'})
                p['name'] = name
                bump()
                return self.send(200, {'name': name})
        if path == '/api/act':
            # панель: одно изменение; совместимо со старым форматом {scope, token, value}
            code = str(b.get('code', ''))
            if not CODE_RE.match(code):
                return self.send(400, {'error': 'нет кода участника'})
            changes = b.get('changes') if isinstance(b.get('changes'), dict) else {str(b.get('token')): b.get('value')}
            if len(changes) != 1 and not (len(changes) == 2 and set(changes) == {'title', 'lead'}):
                return self.send(400, {'error': 'с панели – одно изменение'})
            with LOCK:
                c, body = act(code, b.get('art', 'deck'), b.get('scope'), changes, 'panel')
                return self.send(c, body)
        if path == '/api/agent':
            # агент участника: блок сайта, до 6 полей дизайн-системы за одно действие
            code = str(b.get('code', ''))
            if not CODE_RE.match(code):
                return self.send(400, {'error': 'нет кода участника'})
            art = b.get('art', 'site')
            scope = b.get('block', b.get('scope'))
            changes = b.get('changes')
            if not isinstance(changes, dict):
                return self.send(400, {'error': 'changes – объект полей, см. /api/schema'})
            with LOCK:
                c, body = act(code, art, scope, changes, 'agent')
                return self.send(c, body)
        if path == '/api/year/lock':
            code, block = str(b.get('code', '')), b.get('block')
            with LOCK:
                p = S['people'].get(code) if CODE_RE.match(code) else None
                if not p or not p['name']:
                    return self.send(400, {'error': 'нет участника: сначала имя на панели /year/p/'})
                if block == 'all' or block not in ARTS['year']['parts']:
                    c, body = deny(400, p['name'], str(block)[:20], 'замок ставится на один блок из списка, весь сайт нельзя')
                    return self.send(c, body)
                if S['frozen'].get('year'):
                    return self.send(423, {'error': 'ведущий заморозил сайт'})
                lk = live_locks().get(block)
                if lk and lk['code'] != code:
                    return self.send(409, {'error': f"занято: {lk['name']} правит ещё {int(lk['until'] - now())} с", 'busy': True})
                for bb in [x for x, l in S['locks'].items() if l['code'] == code]:
                    S['locks'].pop(bb)
                S['locks'][block] = {'code': code, 'name': p['name'], 'until': now() + LOCK_S}
                event('lock', p['name'], block, 'взял блок на 60 с')
                bump()
                return self.send(200, {'ok': True, 'block': block, 'seconds': LOCK_S})
        if path == '/api/year/ask':
            code, block = str(b.get('code', '')), b.get('block')
            ask = clean_text(b.get('ask', ''), 200)
            if ask and BAD_ASK.search(ask):
                with LOCK:
                    p = S['people'].get(code) or {}
                    c, body = deny(400, p.get('name', ''), str(block), 'просьба меняет правила или весь сайт – агент правит только один блок в рамках схемы')
                    return self.send(c, body)
            if not CODE_RE.match(code) or block not in ARTS['year']['parts'] or block == 'radar' or not ask:
                return self.send(400, {'error': 'нужны блок и просьба'})
            with LOCK:
                expire_jobs()
                p = S['people'].get(code)
                if not p or not p['name']:
                    return self.send(400, {'error': 'сначала имя на своей панели'})
                if not S['agent_on']:
                    return self.send(423, {'error': 'серверный агент выключен ведущим'})
                if S['frozen'].get('year'):
                    return self.send(423, {'error': 'ведущий заморозил сайт'})
                if len(S['jobs']) >= AGENT_MAX:
                    return self.send(429, {'error': 'агент на сегодня всё: 40 задач'})
                mine = [j for j in S['jobs'] if j['code'] == code]
                if mine and now() - mine[-1]['t'] < AGENT_GAP:
                    return self.send(429, {'error': 'агента можно просить раз в 2 минуты', 'wait': round(AGENT_GAP - (now() - mine[-1]['t']), 1)})
                if sum(1 for j in S['jobs'] if j['status'] in ('queued', 'running')) >= 8:
                    return self.send(429, {'error': 'очередь полна, попробуй через минуту'})
                j = {'id': len(S['jobs']) + 1, 't': now(), 'code': code, 'name': p['name'], 'block': block, 'ask': ask, 'status': 'queued'}
                S['jobs'].append(j)
                bump()
                return self.send(200, {'ok': True, 'job': j['id']})
        m = re.fullmatch(r'/api/worker/([A-Za-z0-9_-]{8,64})/done', path)
        if m:
            if not self.is_worker(m.group(1)):
                return self.send(404, {'error': 'нет'})
            with LOCK:
                j = next((x for x in S['jobs'] if x['id'] == b.get('id') and x['status'] == 'running'), None)
                if not j:
                    return self.send(404, {'error': 'нет такой задачи в работе'})
                ch = b.get('changes')
                S['locks'].pop(j['block'], None)
                if not isinstance(ch, dict) or 'point' in ch:
                    j['status'], j['error'] = 'failed', clean_text(b.get('error', 'агент не вернул поля'), 120)
                    bump()
                    return self.send(200, {'ok': False})
                c, body = act(j['code'], 'year', j['block'], ch, 'server-agent')
                if c == 200:
                    j['status'], j['action'], j['applied'] = 'done', body['id'], body['applied']
                else:
                    j['status'], j['error'] = 'failed', body.get('error', 'отказ')
                j['finished'] = now()
                bump()
                return self.send(200, {'ok': c == 200, 'result': body})
        m = re.fullmatch(r'/api/host/([A-Za-z0-9_-]{8,64})/(\w+)', path)
        if m:
            if not self.is_host(m.group(1)):
                return self.send(404, {'error': 'нет'})
            cmd = m.group(2)
            art = b.get('art')
            arts = [art] if art in ARTS else list(ARTS)
            with LOCK:
                if cmd == 'state':
                    return self.send(200, public_view(full=True))
                if cmd == 'freeze':
                    for x in arts:
                        S['frozen'][x] = bool(b.get('on'))
                elif cmd == 'cooldown':
                    S['cooldown'] = 60 if b.get('s') == 60 else 30
                elif cmd == 'restore':
                    v = next((x for x in S['versions'] if x['n'] == b.get('n')), None)
                    if not v or 'year' not in v:
                        return self.send(404, {'error': 'нет версии'})
                    a = {'id': S['next_id'], 't': now(), 'code': '', 'name': 'ведущий', 'art': 'year', 'scope': 'all',
                         'changes': {'restore': v['n']}, 'via': 'host', 'snap': v['year']}
                    S['next_id'] += 1
                    S['actions'].append(a)
                    event('restore', 'ведущий', 'all', f"сайт возвращён к версии {v['n']}")
                    S['rev'] += 1
                    save()
                    n = commit(f"возврат к v{v['n']}")
                    return self.send(200, {'ok': True, 'n': n})
                elif cmd == 'agent':
                    S['agent_on'] = bool(b.get('on'))
                elif cmd == 'revert':
                    a = next((x for x in S['actions'] if x['id'] == b.get('id')), None)
                    if not a:
                        return self.send(404, {'error': 'нет действия'})
                    a['reverted'] = not a.get('reverted')
                elif cmd == 'commit':
                    n = commit('ведущий')
                    return self.send(200, {'ok': True, 'n': n})
                elif cmd == 'practice':
                    op = b.get('op')
                    if op == 'start':
                        S['practice'] = {'start': now(), 'kind': 'deck' if b.get('kind') == 'deck' else 'site'}
                    elif op == 'stop':
                        S['practice'] = None
                    elif op == 'next' and S['practice']:
                        el = now() - S['practice']['start']
                        acc = 0
                        for _, d in PHASES[S['practice'].get('kind', 'site')]:
                            acc += d
                            if el < acc:
                                S['practice']['start'] -= (acc - el)
                                break
                elif cmd == 'reset':
                    if b.get('sure') != 'да':
                        return self.send(400, {'error': 'подтверди'})
                    commit('перед очисткой')
                    S['actions'] = [a for a in S['actions'] if a.get('art', 'deck') not in arts]
                    if 'year' in arts:
                        S['jobs'] = []
                    if len(arts) == len(ARTS):
                        for p in S['people'].values():
                            p['count'], p['last'] = 0, 0
                else:
                    return self.send(404, {'error': 'нет команды'})
                bump()
                return self.send(200, {'ok': True})
        return self.send(404, {'error': 'нет'})


def main():
    global ARGS
    ap = argparse.ArgumentParser()
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--port', type=int, default=8979)
    ap.add_argument('--data', default=str(ROOT / 'data'))
    ap.add_argument('--origin', default='http://127.0.0.1:8979')
    ap.add_argument('--build', default='dev')
    ap.add_argument('--commit-every', type=int, default=90)
    ARGS = ap.parse_args()
    load()
    threading.Thread(target=committer, daemon=True).start()
    srv = ThreadingHTTPServer((ARGS.host, ARGS.port), H)
    srv.daemon_threads = True
    print(f'deck-together {ARGS.build} on {ARGS.host}:{ARGS.port} data={ARGS.data}', flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()

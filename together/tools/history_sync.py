#!/usr/bin/env python3
"""Раз в 5 минут выгружает версии сайта года и ленту событий в together/history/ и пушит в ветку together-w4.

    python3 -B history_sync.py --repo ~/repos/f26-lab-together-w4 [--once] [--every 300]

Перед каждым push – секрет-скан: ключ ведущего (из STATUS.md рядом, в репозиторий не попадает), адреса /host/
и gitleaks по добавленным файлам. Найдено – push не делается, причина в журнале.
"""
import argparse, json, pathlib, re, subprocess, sys, time, urllib.request

BASE = 'https://deck-together.lab.aimindset.org'
HERE = pathlib.Path(__file__).resolve().parent
KIND = {'design': 'поменял дизайн-систему', 'block': 'изменил блок', 'lock': 'поставил гейт', 'agent': 'агент сделал',
        'denied': 'гейт не пустил', 'restore': 'вернул версию'}


def get(path):
    with urllib.request.urlopen(urllib.request.Request(BASE + path, headers={'User-Agent': 'together-history'}), timeout=20) as f:
        return json.loads(f.read())


def sh(repo, *a, check=True):
    return subprocess.run(['git', '-C', str(repo), *a], capture_output=True, text=True, check=check)


def secrets():
    f = HERE.parent / 'STATUS.md'
    st = f.read_text() if f.exists() else ''
    return set(re.findall(r'/host/([A-Za-z0-9_-]{16,})', st))


def scan(repo):
    diff = sh(repo, 'diff', '--cached').stdout
    for k in secrets():
        if k in diff:
            return 'ключ ведущего в изменениях'
    if re.search(r'/host/[A-Za-z0-9_-]{16,}', diff):
        return 'адрес /host/ с ключом в изменениях'
    r = subprocess.run(['gitleaks', 'git', '--staged', '--no-banner', '--redact', str(repo)], capture_output=True, text=True)
    if r.returncode not in (0,):
        return 'gitleaks: ' + (r.stdout + r.stderr)[-200:]
    return None


def once(repo, state):
    h = repo / 'together' / 'history'
    h.mkdir(parents=True, exist_ok=True)
    s = get('/api/state')
    new = []
    for v in s['versions']:
        f = h / f"v{v['n']:03d}.json"
        if not f.exists():
            snap = get(f"/api/v/{v['n']}")
            f.write_text(json.dumps({'n': v['n'], 't': v['t'], 'sha': v['sha'], 'actions': v['actions'], 'year': snap.get('year')},
                                    ensure_ascii=False, indent=1))
            new.append(v['n'])
    ev = s.get('events', [])
    (h / 'events.jsonl').write_text(''.join(json.dumps(e, ensure_ascii=False) + '\n' for e in ev))
    (h / 'year-now.json').write_text(json.dumps(s['year'], ensure_ascii=False, indent=1))
    sh(repo, 'add', 'together/history')
    if not sh(repo, 'diff', '--cached', '--name-only').stdout.strip():
        return 'без изменений'
    since = state.get('t', 0)
    fresh = [e for e in ev if e['t'] > since]
    lines = [f"{e['icon']} {e['name']} · {KIND.get(e['kind'], e['kind'])}{' · ' + e['block'] if e.get('block') and e['block'] != 'all' else ''}" for e in fresh][-15:]
    head = f"together history: {'версии ' + ', '.join('v' + str(n) for n in new) if new else 'лента'} · событий {len(fresh)}"
    bad = scan(repo)
    if bad:
        sh(repo, 'reset', '-q', 'together/history', check=False)
        return 'push остановлен: ' + bad
    sh(repo, 'commit', '-q', '-m', head + '\n\n' + '\n'.join(lines))
    r = sh(repo, 'push', '-q', 'origin', 'together-w4', check=False)
    state['t'] = max([since] + [e['t'] for e in ev])
    return head + (' · push ok' if r.returncode == 0 else ' · push не прошёл: ' + r.stderr[-150:])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--every', type=int, default=300)
    ap.add_argument('--once', action='store_true')
    a = ap.parse_args()
    repo = pathlib.Path(a.repo).expanduser()
    (HERE / 'history_sync.pid').write_text(str(__import__('os').getpid()))
    state = {}
    while True:
        try:
            print(time.strftime('%H:%M:%S'), once(repo, state), flush=True)
        except Exception as e:
            print(time.strftime('%H:%M:%S'), 'ошибка', e, flush=True)
        if a.once:
            return
        time.sleep(a.every)


if __name__ == '__main__':
    sys.exit(main())

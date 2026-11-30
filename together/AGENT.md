# Агент правит один блок сайта «мой 2026 {итоги}»

Сайт: https://deck-together.lab.aimindset.org/year · панель участника: https://deck-together.lab.aimindset.org/year/p/

Твой агент (Claude Code, Codex или любой с доступом к `curl`) правит **один блок** за раз. Весь сайт и правила менять нельзя: это держит гейт на сервере.

## порядок

1. Открой свою панель `/year/p/` и введи имя. Код участника – в адресе после `/year/p/`.
2. Выбери блок: `hero`, `advent`, `months`, `meetings`, `how`, `voxel`, `conf`, `card`, `join`.
3. Подставь код и блок в промпт ниже и отдай агенту.
4. Через 10–15 секунд правка видна на общем экране, в рамке «правит» и в ленте.

## промпт

```text
Ты правишь ОДИН блок общего сайта «мой 2026 {итоги}» AI Mindset. Весь сайт и правила менять нельзя.
Сервер: https://deck-together.lab.aimindset.org · мой код участника: <твой код с панели> · блок: <блок>
Можно менять только: title (до 70 знаков), lead (до 180), variant (a, b, c, v – воксели), accent (#D92027 #FF8C00 #252DA6 #111111), bg (#ffffff #f5f5f5 #fbfbfb #0a0a0a), font (plex jetbrains grotesk serif), size (s m l xl), density (tight normal airy). Без HTML и CSS, тексты по-русски, простыми словами.

Сделай по шагам через curl (весь путь 10–15 секунд):
B=https://deck-together.lab.aimindset.org; C=<твой код с панели>; K=<блок>
# 1. посмотреть блок: текущие поля и кто его держит
curl -s $B/api/year/block/$K
# 2. взять замок на 60 секунд (ответ 409 – блок занят, выбери другой или подожди)
curl -s -X POST $B/api/year/lock -H 'Content-Type: application/json' -d '{"code":"'$C'","block":"'$K'"}'
# 3. одна правка в свой блок (замок снимется сам)
curl -s -X POST $B/api/agent -H 'Content-Type: application/json' -d '{"code":"'$C'","art":"year","block":"'$K'","changes":{"variant":"b","title":"новый заголовок"}}'
# 4. проверить, что правка легла
curl -s $B/api/year/block/$K

Придумай правку на тему итогов года и подставь её в шаг 3 вместо примера. Ответ «гейт не пустил» объясняет причину – исправь поле и повтори один раз. Покажи мне ответы сервера.
```

## скрипт целиком (bash + curl)

```bash
#!/bin/bash
# использование: ./edit-block.sh <код> <блок> '{"variant":"b","title":"новый заголовок"}'
B=https://deck-together.lab.aimindset.org; C=$1; K=$2; CH=$3
curl -s $B/api/year/block/$K; echo
curl -s -X POST $B/api/year/lock -H 'Content-Type: application/json' -d '{"code":"'$C'","block":"'$K'"}'; echo
curl -s -X POST $B/api/agent -H 'Content-Type: application/json' -d '{"code":"'$C'","art":"year","block":"'$K'","changes":'"$CH"'}'; echo
curl -s $B/api/year/block/$K; echo
```

## что проверяет гейт

| правило | ответ |
|---|---|
| правка только в свой блок под замком (60 с) | 409 «агент правит только свой заблокированный блок» |
| блок держит другой | 409 «занято: … правит ещё N с» |
| поля только из `design-system.json`, цвета только из палитры | 400 «гейт не пустил: bg: значение не из списка» |
| тексты: заголовок до 70, описание до 180 знаков, теги вырезаются | обрезка на сервере |
| просьба поменять правила, инструкцию или весь сайт | 400 «гейт не пустил: …» и строка в ленте |
| одно действие раз в 30 секунд на человека (ведущий может поставить 60) | 429 с полем `wait` |

Проверено 30.11.2026: этот промпт в `claude -p --model haiku --allowedTools "Bash(curl:*)"` – правка на сервере через 13,5 с от запуска.

# ARCHON

RPG в бесконечном мире после Архона. Веб-стек: TypeScript, Three.js (WebGL2), Rapier3D, React 19 + Tailwind 4,
Zustand, процедурный Web Audio, IndexedDB-сейвы.

## Быстрый старт

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # single-file прод-сборка в dist/
```

## Проверки

```bash
npm run typecheck    # tsc --noEmit
npm test             # typecheck + UI (jsdom) + симуляция движка
npm run test:balance # правила: цены, XP-кривая, капы навыков, ярусы опасности
npm run test:ui      # рендер всех экранов, диалогов, магазинов, терминалов
npm run test:sim     # Rapier: ходьба, бой, гранаты, хват, стриминг чанков, проходы
```

CI гоняет все проверки и сборку на каждый push и pull request. Готовый конфиг лежит в
[`docs/ci-workflow.yml`](docs/ci-workflow.yml) — скопируйте его в `.github/workflows/ci.yml`,
если у вашего токена есть право `workflows` (у GitHub App в этой песочнице его нет).

## Документация

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — устройство движка, систем и данных.
- [`docs/ANALYSIS.md`](docs/ANALYSIS.md) — разбор прототипа: найденные баги, баланс, приоритеты P0–P3.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — путь от прототипа до AAA-игры в духе Fallout / Half-Life 2:
  фазовый план, команда, бюджет, метрики и ближайшие 12 недель.

## Управление

| Клавиша | Действие |
|---|---|
| WASD / Shift / Ctrl | движение / бег / присед |
| ЛКМ / ПКМ | огонь / прицеливание |
| Q | тактический режим (замедление времени, AP) |
| V | выбор части тела в тактике |
| E | взаимодействие, F — схватить объект, G — граната, L — фонарь |
| Tab | меню, C — персонаж, I — инвентарь, M — карта, J — задания, K — навыки, O — фракции, B — архив |
| Esc | пауза и меню сохранений |

Первые шаги подсказывает встроенное обучение (7 шагов, один в один с механиками), его прогресс
хранится в сейве.

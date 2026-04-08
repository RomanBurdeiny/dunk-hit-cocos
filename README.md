# Dunk Hit (учебный клон механики)

Проект для **Cocos Creator 3.8.x** (подойдёт и **3.6+**) на **TypeScript**: логика (`GameModel`, `BallPhysics`, `BasketDetector`) отделена от UI (`GamePresenter`).

## Быстрый запуск (минимум действий в редакторе)

1. Установите [Cocos Dashboard](https://www.cocos.com/en/creator/download) и **Cocos Creator 3.8.x** (или 3.6+).
2. **Вариант А — открыть только этот репозиторий:** `Файл → Открыть проект` → папка `dunk-hit-cocos`. Если сцены нет, создайте: `Файл → Новая сцена`, сохраните как `assets/scenes/Main.scene`, в иерархии оставьте стандартный **Canvas** (как в новом 2D-проекте).
3. **Вариант Б — надёжнее:** в Dashboard создайте новый проект **Empty / 2D**, затем скопируйте в него папки **`assets`**, **`settings`**, **`package.json`**, **`tsconfig.json`**, **`typings`** из этого репозитория (замена/слияние). Откройте **готовую сцену** шаблона (с Canvas).
4. Выберите узел **Canvas** (тот, на котором уже есть компонент **Canvas**).
5. **Add Component → Custom Script → `DunkGameController`** — это единственная обязательная ручная настройка.  
   **Не нужно** проставлять `menuRoot`, мяч, корзину и т.д.: если поля пустые, при запуске вызывается `buildRuntimeGameUi()` и интерфейс собирается из цветных спрайтов и лейблов.
6. **Project → Project Settings → General** — назначьте текущую сцену **Launch Scene** (если редактор ещё не подставил её сам).
7. Нажмите **Preview / Play (▶)**.

Опционально в инспекторе у `DunkGameController`: `ballBurst` (частицы), `screenWrap`, или свои ноды вместо автосборки (если задать `menuRoot` вручную, автогенерация **не** выполняется).

## Ручная привязка UI (если не нужен автоген)

См. таблицу полей в истории коммитов или задайте всё в инспекторе согласно именам свойств в `DunkGameController.ts`. Для полоски таймера заливке нужен **Anchor (1, 0.5)**.

## Механика

- Экраны меню → игра → таймаут; таймер после первого гола; 5 с, сброс при голе; красная полоска при остатке времени меньше 1.5 с.
- Рекорд в `sys.localStorage` (`dunk_hit_best_v1`).

## IDE без открытого Creator

В репозитории есть `typings/cc.d.ts` и автономный `tsconfig.json`, чтобы VS Code / Cursor не ругались на модуль `cc` до генерации `temp/`.

## GitHub

```bash
git add .
git commit -m "chore: update"
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

# Dunk Hit (учебный клон механики)

Проект для **Cocos Creator 3.8.x** (подойдёт и **3.6+**) на **TypeScript**: логика (`GameModel`, `BallPhysics`, `BasketDetector`) отделена от UI (`GamePresenter`).

## Быстрый запуск (минимум действий в редакторе)

1. Установите [Cocos Dashboard](https://www.cocos.com/en/creator/download) и **Cocos Creator 3.8.x** (или 3.6+).
2. Откройте проект `dunk-hit-cocos`. Любая сцена подойдёт, даже **пустая** с только светом и камерой.
3. **Самый простой старт:** в **Hierarchy** создайте пустой узел **Create → Create Empty Node** в корне сцены (рядом с Main Camera), назовите `Game`. С выделенным `Game` нажмите **Add Component → Custom Script → `DunkHitAutoStart`**. Сохраните сцену (`Ctrl+S`).
4. **Project → Project Settings → General** — назначьте эту сцену **Launch Scene**.
5. Нажмите **Preview / Play (▶)** сверху.

После Play в окне превью должен появиться **синий фон**, текст **DUNK HIT**, **TAP TO DUNK!**, оранжевый квадрат (мяч). Тап по экрану начинает раунд — появится корзина и таймер после первого гола. **Консоль (Console)** внизу: **0 ошибок (красных)** во время этого — хороший признак.

**Альтернатива без `DunkHitAutoStart`:** на узле с компонентом **Canvas** (как в шаблоне 2D) повесьте только **`DunkGameController`** — поля можно не заполнять, UI соберётся сам.

В **Ассетах** нет ошибок и предупреждений компиляции скриптов — нужно, но **недостаточно**: без шага 3–4 скрипты не запускаются (у вас в сцене должен быть либо `DunkHitAutoStart`, либо Canvas + `DunkGameController`).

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

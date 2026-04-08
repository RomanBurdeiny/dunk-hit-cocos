# Dunk Hit (учебный клон механики)

Проект для **Cocos Creator 3.8.x** (подойдёт и 3.6+) на **TypeScript** с разделением логики (`GameModel`, `BallPhysics`, `BasketDetector`) и отображения (`GamePresenter`).

## Сборка сцены в редакторе

1. Установите [Cocos Dashboard](https://www.cocos.com/en/creator/download) и Creator **3.8.x**.
2. Откройте папку проекта (`Файл → Открыть проект`). Дождитесь импорта скриптов (создастся `temp/`, обновится `tsconfig.json`).
3. Создайте сцену **Main**: `assets/scenes/Main.scene`.
4. На корневой **Canvas** повесьте компонент `DunkGameController` и назначьте ссылки:

| Свойство | Назначение |
|----------|------------|
| `menuRoot` | Корень UI меню (лого, рекорд, туториал, «TAP TO DUNK!») |
| `gameOverRoot` | Панель «TIME OUT…», очки, рекорд, кнопка |
| `tutorialLabel` | Пульсирующий текст подсказки |
| `introTapLabel` | Текст вида «TAP TO DUNK!» |
| `scoreLabel` | Счёт во время игры (под таймером по центру) |
| `menuBestLabel` | Рекорд на экране меню |
| `overScoreLabel` / `overBestLabel` | Итог и рекорд на финале |
| `timeoutLabel` | Строка «TIME OUT…» |
| `timerRoot` | Контейнер полоски таймера (скрывается до первого попадания) |
| `timerBarSprite` | Спрайт заливки полоски (цвет меняется с голубого на красный при остатке < 1.5 с) |
| `timerBarUi` | `UITransform` той же ноды — ширина = оставшееся время |
| `timerFullWidth` | Ширина полоски при 100% (например 520) |
| `ballNode` / `hoopNode` | Визуалы мяча и корзины |
| `tryAgainButton` | Кнопка **TRY AGAIN** |
| `ballBurst` | _(опционально)_ `ParticleSystem2D` на мяче |
| `screenWrap` | _(опционально)_ включает бонус «вылет с одного края — появление с другого» |

**Таймер:** у спрайта заливки выставьте **Anchor (1, 0.5)** и привяжите к правому краю фона полоски, чтобы убывание шла **справа налево**.

5. В **Project → Project Settings → Design Resolution** задайте, например, **720×1280**, **Fit Width** — как в `settings/v2/packages/project.json`.
6. Сохраните сцену и назначьте её **стартовой** в **Project → Project Settings → General**.

## Механика (реализовано)

- Экраны **А / Б / В**: меню → геймплей → таймаут.
- Тап в любом месте: прыжок мяча к корзине, суммирование импульсов в воздухе.
- Отскок от пола с «упругостью» от пика дуги.
- Отражение от боковых границ (или **screen wrap** при флаге).
- Первое попадание: старт таймера **5 с**, дальнейшие попадания сбрасывают таймер; при **≤ 1.5 с** полоска красная.
- Корзина после гола — противоположная сторона и случайная высота в допустимых пределах.
- Рекорд в `sys.localStorage` (`dunk_hit_best_v1`).

## GitHub

```bash
cd dunk-hit-cocos
git init
git add assets package.json settings tsconfig.json README.md .gitignore
git commit -m "feat: dunk-hit gameplay (Cocos 3 + TypeScript)"
```

Далее создайте репозиторий на https://github.com и выполните `git remote add` / `git push`.

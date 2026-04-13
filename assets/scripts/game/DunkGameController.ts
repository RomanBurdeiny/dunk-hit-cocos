import {
  _decorator,
  Button,
  Color,
  Component,
  EventTouch,
  Graphics,
  input,
  Input,
  Label,
  Node,
  ParticleSystem2D,
  UITransform,
  Vec3,
  view,
} from 'cc';
import { BallPhysics } from '../core/BallPhysics';
import { BasketDetector } from '../core/BasketDetector';
import type { HoopCollisionResult } from '../core/HoopCollision';
import { GameModel } from '../core/GameModel';
import { GamePhase } from '../core/GamePhase';
import { ballRollSpinStepDeg } from './ballRoll';
import { GameLayout } from './GameLayout';
import { applyHoopDirectedTap, spinKickFromTapSign } from './gameTap';
import { BestScoreStorage } from './bestScoreStorage';
import { GamePresenter, type GamePresenterDeps } from './GamePresenter';
import { HoopDebugOverlay } from './HoopDebugOverlay';
import { advancePlayingPhysics } from './playingPhysics';
import { ensureBallSmokeTrail, setSmokeTrailActive } from './ballSmokeTrail';
import {
  buildRuntimeGameUi,
  ensureCanvasCamera,
  relayoutRuntimeGameUi,
  spawnBallTapBurst,
  spawnFloorDustPuff,
} from './runtimeUiFactory';
import { paintSolidRect } from './uiPaint';
import { applyResponsiveDesignResolution } from './viewSizing';

const { ccclass, property } = _decorator;

@ccclass('DunkGameController')
export class DunkGameController extends Component {
  @property(Node)
  menuRoot: Node | null = null;

  @property(Node)
  gameOverRoot: Node | null = null;

  @property(Label)
  tutorialLabel: Label | null = null;

  /** Заголовок меню (если null — задаётся в buildRuntimeGameUi). */
  @property(Label)
  menuTitleLabel: Label | null = null;

  @property(Label)
  introTapLabel: Label | null = null;

  @property(Label)
  scoreLabel: Label | null = null;

  @property(Label)
  menuBestLabel: Label | null = null;

  @property(Label)
  overScoreLabel: Label | null = null;

  @property(Label)
  overBestLabel: Label | null = null;

  @property(Label)
  timeoutLabel: Label | null = null;

  @property(Node)
  timerRoot: Node | null = null;

  @property(Graphics)
  timerBarGraphics: Graphics | null = null;

  @property(UITransform)
  timerBarUi: UITransform | null = null;

  @property
  timerFullWidth = 520;

  @property(Node)
  ballNode: Node | null = null;

  @property(Node)
  hoopNode: Node | null = null;

  @property(Button)
  tryAgainButton: Button | null = null;

  /** Узел с тенью+текстом «TRY AGAIN» (для пульсации на Game Over); задаётся в buildRuntimeGameUi. */
  @property(Node)
  tryAgainPulseTarget: Node | null = null;

  /** Доп.: частицы при тапе (жизнь ~1 с в настройках Burst) */
  @property(ParticleSystem2D)
  ballBurst: ParticleSystem2D | null = null;

  /** Горизонт: вышел справа — появляется слева и наоборот */
  @property
  screenWrap = true;

  /** Показать линию проёма и центр коллайдера (тот же мир X/Y, что у мяча). */
  @property
  hoopColliderDebugDraw = false;

  private readonly model = new GameModel();
  private readonly bestScoreStorage = new BestScoreStorage();
  private readonly hoopDebug = new HoopDebugOverlay();
  private layout: GameLayout | null = null;
  private ball: BallPhysics | null = null;
  private readonly detector = new BasketDetector();
  private presenter: GamePresenter | null = null;

  private readonly timerBarDefaultFill = new Color(80, 180, 255, 255);

  /** Визуальный вращающийся угол мяча (градусы), накапливается от vx и тапов. */
  private ballSpinDeg = 0;

  private readonly hoopCollisionScratch: HoopCollisionResult = {
    rimHit: false,
    boardHit: false,
    hitStrength: 0,
  };

  /** Любое касание обода в текущей попытке до засчёта — не идеальное попадание. */
  private readonly rimTouchedThisAttempt = { current: false };
  private ballSmokePs: ParticleSystem2D | null = null;
  private smokeTrailOn = false;
  private inResize = false;

  onLoad(): void {
    applyResponsiveDesignResolution();
    this.hydrateBest();
    ensureCanvasCamera(this.node);
    this.rebuildLayout();
    if (!this.menuRoot) {
      try {
        buildRuntimeGameUi(this);
      } catch (e) {
        console.error('[DunkGameController] buildRuntimeGameUi:', e);
      }
    }
    this.wireUi();
    input.on(Input.EventType.TOUCH_START, this.onTouch, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    view.on('canvas-resize', this.onResize, this);
  }

  onDestroy(): void {
    this.unschedule(this.stopBurst);
    input.off(Input.EventType.TOUCH_START, this.onTouch, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    view.off('canvas-resize', this.onResize, this);
    this.tryAgainButton?.node.off(Button.EventType.CLICK, this.onTryAgain, this);
  }

  start(): void {
    this.fullReset();
  }

  update(dt: number): void {
    if (this.model.phase !== GamePhase.Playing || !this.layout || !this.ball || !this.presenter)
      return;

    if (this.model.timerActive && this.model.tickTimer(dt)) {
      this.persistBest();
      this.clearSmokeTrail();
      this.syncView();
      return;
    }

    this.model.tickHoopOscillation(dt);

    const phys = advancePlayingPhysics(
      dt,
      this.model,
      this.layout,
      this.ball,
      this.detector,
      this.hoopCollisionScratch,
      this.rimTouchedThisAttempt,
      this.screenWrap,
      (strength, rimRelX) => this.presenter!.kickHoopRecoil(strength, rimRelX),
    );

    if (phys.basket) {
      this.model.onBasketScored(phys.perfect);
      /** Сначала позиция + scale кольца из модели, потом «вспышка» — иначе твин видит старый facing. */
      this.syncView();
      this.presenter.flashHoop();
    }

    this.ballSpinDeg -= ballRollSpinStepDeg(this.ball, dt);

    if (phys.floorDust && this.ballNode?.parent) {
      spawnFloorDustPuff(this.ballNode.parent, phys.floorDust.x, phys.floorDust.y);
    }

    this.updateBallSmokeTrail();
    this.syncView();
  }

  private onResize(): void {
    if (this.inResize) return;
    this.inResize = true;
    try {
      applyResponsiveDesignResolution();
      relayoutRuntimeGameUi(this);
      const phase = this.model.phase;
      this.presenter?.cancelRoundEnterIntro();
      this.rebuildLayout();
      if (!this.layout || !this.ball || !this.presenter) return;
      if (phase === GamePhase.Menu || phase === GamePhase.GameOver) {
        this.fullReset();
        return;
      }
      this.layout.clampBallToPlayBounds(this.ball, this.screenWrap);
      this.syncView();
    } finally {
      this.inResize = false;
    }
  }

  private rebuildLayout(): void {
    const vs = view.getVisibleSize();
    const w = vs.width;
    const h = vs.height;
    const short = Math.min(w, h);
    const topR = Math.min(220, short * 0.14);
    const botR = Math.min(200, short * 0.12);
    this.layout = new GameLayout(w, h, topR, botR);
    if (!this.layout) return;
    const floor = this.layout.floorY;
    if (!this.ball) {
      this.ball = new BallPhysics(
        this.layout.ballStartX(),
        this.layout.ballStartY(),
        floor,
      );
    }
    this.ball.setScreenWrap(this.screenWrap);
  }

  private presenterDeps(): GamePresenterDeps {
    return {
      menuRoot: this.menuRoot!,
      gameOverRoot: this.gameOverRoot!,
      tutorialLabel: this.tutorialLabel,
      menuTitleLabel: this.menuTitleLabel,
      introTapLabel: this.introTapLabel,
      scoreLabel: this.scoreLabel,
      menuBestLabel: this.menuBestLabel,
      overScoreLabel: this.overScoreLabel,
      overBestLabel: this.overBestLabel,
      timerBarGraphics: this.timerBarGraphics,
      timerBarUi: this.timerBarUi,
      timerFullWidth: this.timerFullWidth,
      timerRoot: this.timerRoot,
      hoopNode: this.hoopNode!,
      ballNode: this.ballNode!,
      tryAgainPulseHolder: this.tryAgainPulseTarget,
    };
  }

  private wireUi(): void {
    if (!this.menuRoot || !this.gameOverRoot || !this.ballNode || !this.hoopNode) {
      console.error('[DunkGameController] Не удалось собрать UI (wireUi).');
      return;
    }
    this.presenter = new GamePresenter(this.presenterDeps());

    this.tryAgainButton?.node.on(Button.EventType.CLICK, this.onTryAgain, this);
  }

  private onTryAgain(): void {
    this.model.resetToMenu();
    this.persistBest();
    this.fullReset();
  }

  private onTouch(_ev: EventTouch): void {
    this.handlePrimaryTap();
  }

  private onMouseDown(): void {
    this.handlePrimaryTap();
  }

  private handlePrimaryTap(): void {
    if (!this.layout || !this.ball || !this.presenter) return;

    if (this.model.phase === GamePhase.Menu) {
      this.model.startFromMenu();
      this.rimTouchedThisAttempt.current = false;
      this.detector.reset();
      this.presenter.pulseTutorial(false);
      /** Старт игры с того же центра экрана, что и в меню (0,0); без «сползания» к полу. */
      this.ball.reset(0, 0, this.layout.floorY);
      this.ballSpinDeg = 0;
      const { spinKickSign } = applyHoopDirectedTap(
        this.ball,
        this.layout,
        this.model.hoop.side,
        this.screenWrap,
      );
      this.ballSpinDeg -= spinKickFromTapSign(spinKickSign);
      const slide = Math.max(300, view.getVisibleSize().width * 0.32);
      const hoopEnd = new Vec3(
        this.layout.hoopX(this.model.hoop.side),
        this.layout.hoopYFromNormalized(this.model.hoop.normalizedY),
        0,
      );
      this.presenter.playRoundEnterIntro(hoopEnd, this.model.hoop.side, slide);
      this.syncView();
      return;
    }

    if (this.model.phase === GamePhase.GameOver) return;

    const { burstWorldX, spinKickSign } = applyHoopDirectedTap(
      this.ball,
      this.layout,
      this.model.hoop.side,
      this.screenWrap,
    );
    this.ballSpinDeg -= spinKickFromTapSign(spinKickSign);

    if (this.ballNode?.parent) {
      spawnBallTapBurst(this.ballNode.parent, burstWorldX, this.ball.y);
    }

    this.playTapVfx();
    this.syncView();
  }

  private playTapVfx(): void {
    if (!this.ballBurst) return;
    this.ballBurst.resetSystem();
    this.unschedule(this.stopBurst);
    this.scheduleOnce(this.stopBurst, 1);
  }

  private stopBurst = (): void => {
    this.ballBurst?.stopSystem();
  };

  private fullReset(): void {
    if (!this.layout) this.rebuildLayout();
    if (!this.layout || !this.ball || !this.presenter) return;

    this.presenter.cancelRoundEnterIntro();

    this.ball.setScreenWrap(this.screenWrap);
    this.ball.reset(this.layout.ballStartX(), this.layout.ballStartY(), this.layout.floorY);
    this.ballSpinDeg = 0;
    this.detector.reset();
    this.rimTouchedThisAttempt.current = false;
    this.clearSmokeTrail();
    this.presenter.invalidateHoopFacing();

    if (this.timerBarUi) this.timerBarUi.width = this.timerFullWidth;
    if (this.timerBarGraphics && this.timerBarUi) {
      paintSolidRect(this.timerBarGraphics, this.timerBarUi, this.timerBarDefaultFill);
    }

    this.syncView();
    this.presenter.pulseTutorial(this.model.phase === GamePhase.Menu);
  }

  private clearSmokeTrail(): void {
    this.smokeTrailOn = false;
    setSmokeTrailActive(this.ballSmokePs, false);
  }

  private updateBallSmokeTrail(): void {
    if (!this.ballNode?.parent || !this.layout || !this.ball) return;
    if (this.model.phase !== GamePhase.Playing) {
      if (this.smokeTrailOn) {
        this.smokeTrailOn = false;
        setSmokeTrailActive(this.ballSmokePs, false);
      }
      return;
    }
    const snap = this.model.snapshot();
    const want = snap.smokeTrailActive;
    if (want && !this.ballSmokePs) {
      this.ballSmokePs = ensureBallSmokeTrail(this.ballNode.parent, this.ballNode, this.ballNode.layer);
    }
    if (this.ballSmokePs && want !== this.smokeTrailOn) {
      this.smokeTrailOn = want;
      setSmokeTrailActive(this.ballSmokePs, want);
    } else {
      this.smokeTrailOn = want;
    }
    if (!want || !this.ballSmokePs) return;

    const bx = this.screenWrap ? this.layout.wrapWorldX(this.ball.x) : this.ball.x;
    const by = this.ball.y;
    const v = Math.hypot(this.ball.vx, this.ball.vy);
    let ox = -32;
    let oy = 0;
    if (v > 40) {
      ox = (-this.ball.vx / v) * 42;
      oy = (-this.ball.vy / v) * 42;
    }
    this.ballSmokePs.node.setPosition(bx + ox, by + oy, 0);
  }

  private syncView(): void {
    if (!this.layout || !this.ball || !this.presenter) return;

    const snap = this.model.snapshot();
    const bx = this.screenWrap ? this.layout.wrapWorldX(this.ball.x) : this.ball.x;
    const ballPos = new Vec3(bx, this.ball.y, 0);
    const hoopPos = new Vec3(
      this.layout.hoopX(this.model.hoop.side),
      this.layout.hoopYFromNormalized(this.model.hoop.normalizedY),
      0,
    );
    this.presenter.sync(snap, ballPos, hoopPos, this.ballSpinDeg);
    this.refreshHoopColliderDebug(snap.phase);
  }

  /** Визуализация проёма: не привязана к центру спрайта, а к rimCenterX из hit box. */
  private refreshHoopColliderDebug(phase: GamePhase): void {
    const parent = this.hoopNode?.parent;
    if (!parent || !this.layout || !this.hoopNode) return;
    this.hoopDebug.sync(
      parent,
      this.hoopNode.layer,
      this.layout,
      this.model.hoop.side,
      this.model.hoop.normalizedY,
      phase,
      this.hoopColliderDebugDraw,
    );
  }

  private hydrateBest(): void {
    this.model.seedBestScore(this.bestScoreStorage.read());
  }

  private persistBest(): void {
    this.bestScoreStorage.write(this.model.bestScore);
  }
}

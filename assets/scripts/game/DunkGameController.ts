import {
  _decorator,
  Button,
  Component,
  EventTouch,
  input,
  Input,
  Label,
  Node,
  ParticleSystem2D,
  Sprite,
  sys,
  UITransform,
  Vec3,
  view,
} from 'cc';
import { BallPhysics } from '../core/BallPhysics';
import { BasketDetector } from '../core/BasketDetector';
import { GameModel } from '../core/GameModel';
import { GamePhase } from '../core/GamePhase';
import { GameLayout } from './GameLayout';
import { GamePresenter } from './GamePresenter';
import { buildRuntimeGameUi, ensureCanvasCamera } from './runtimeUiFactory';

const { ccclass, property } = _decorator;

const STORAGE_KEY = 'dunk_hit_best_v1';

@ccclass('DunkGameController')
export class DunkGameController extends Component {
  @property(Node)
  menuRoot: Node | null = null;

  @property(Node)
  gameOverRoot: Node | null = null;

  @property(Label)
  tutorialLabel: Label | null = null;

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

  @property(Sprite)
  timerBarSprite: Sprite | null = null;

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

  /** Доп.: частицы при тапе (жизнь ~1 с в настройках Burst) */
  @property(ParticleSystem2D)
  ballBurst: ParticleSystem2D | null = null;

  /** Доп.: проход сквозь край экрана */
  @property
  screenWrap = false;

  private readonly model = new GameModel();
  private layout: GameLayout | null = null;
  private ball: BallPhysics | null = null;
  private readonly detector = new BasketDetector();
  private presenter: GamePresenter | null = null;

  onLoad(): void {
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
    view.on('canvas-resize', this.onResize, this);
  }

  onDestroy(): void {
    this.unschedule(this.stopBurst);
    input.off(Input.EventType.TOUCH_START, this.onTouch, this);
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
      this.syncView();
      return;
    }

    const b = this.layout.worldBounds();
    this.ball.step(dt, b);
    const hoop = this.layout.hoopHitBox(this.model.hoop.side, this.model.hoop.normalizedY);
    this.detector.releaseIfClear(this.ball, hoop);

    if (this.detector.tryScore(this.ball, hoop)) {
      this.model.onBasketScored();
      this.presenter.flashHoop();
    }

    this.syncView();
  }

  private onResize(): void {
    const phase = this.model.phase;
    this.rebuildLayout();
    if (!this.layout || !this.ball || !this.presenter) return;
    if (phase === GamePhase.Menu || phase === GamePhase.GameOver) {
      this.fullReset();
      return;
    }
    const b = this.layout.worldBounds();
    this.ball.x = Math.min(b.right, Math.max(b.left, this.ball.x));
    if (this.ball.y < b.floorY) this.ball.y = b.floorY;
    this.syncView();
  }

  private rebuildLayout(): void {
    const vs = view.getVisibleSize();
    const w = vs.width;
    const h = vs.height;
    const topR = Math.min(220, h * 0.14);
    const botR = Math.min(200, h * 0.12);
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

  private wireUi(): void {
    if (!this.menuRoot || !this.gameOverRoot || !this.ballNode || !this.hoopNode) {
      console.error('[DunkGameController] Не удалось собрать UI (wireUi).');
      return;
    }
    if (this.timeoutLabel) this.timeoutLabel.string = 'TIME OUT…';

    this.presenter = new GamePresenter(
      this.menuRoot,
      this.gameOverRoot,
      this.tutorialLabel,
      this.introTapLabel,
      this.scoreLabel,
      this.menuBestLabel,
      this.overScoreLabel,
      this.overBestLabel,
      this.timerBarSprite,
      this.timerBarUi,
      this.timerFullWidth,
      this.timerRoot,
      this.hoopNode,
      this.ballNode,
    );

    this.tryAgainButton?.node.on(Button.EventType.CLICK, this.onTryAgain, this);
  }

  private onTryAgain(): void {
    this.model.resetToMenu();
    this.persistBest();
    this.fullReset();
  }

  private onTouch(ev: EventTouch): void {
    if (!this.layout || !this.ball || !this.presenter) return;

    if (this.model.phase === GamePhase.Menu) {
      this.model.startFromMenu();
      this.detector.reset();
      this.presenter.pulseTutorial(false);
      this.ball.reset(this.layout.ballStartX(), this.layout.ballStartY(), this.layout.floorY);
      this.syncView();
      return;
    }

    if (this.model.phase === GamePhase.GameOver) return;

    const hoopX = this.layout.hoopX(this.model.hoop.side);
    this.ball.tapToward(hoopX);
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

    this.ball.setScreenWrap(this.screenWrap);
    this.ball.reset(this.layout.ballStartX(), this.layout.ballStartY(), this.layout.floorY);
    this.detector.reset();

    if (this.timerBarUi) this.timerBarUi.width = this.timerFullWidth;

    this.syncView();
    this.presenter.pulseTutorial(this.model.phase === GamePhase.Menu);
  }

  private syncView(): void {
    if (!this.layout || !this.ball || !this.presenter) return;

    const snap = this.model.snapshot();
    const ballPos = new Vec3(this.ball.x, this.ball.y, 0);
    const hoopPos = new Vec3(
      this.layout.hoopX(this.model.hoop.side),
      this.layout.hoopYFromNormalized(this.model.hoop.normalizedY),
      0,
    );
    this.presenter.sync(snap, ballPos, hoopPos);
  }

  private hydrateBest(): void {
    try {
      const raw = sys.localStorage.getItem(STORAGE_KEY);
      const n = raw ? parseInt(raw, 10) : 0;
      if (!Number.isNaN(n)) this.model.seedBestScore(n);
    } catch {
      /* ignore */
    }
  }

  private persistBest(): void {
    try {
      sys.localStorage.setItem(STORAGE_KEY, String(this.model.bestScore));
    } catch {
      /* ignore */
    }
  }
}

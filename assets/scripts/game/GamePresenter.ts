import { Color, Graphics, Label, Node, tween, Tween, UITransform, UIOpacity, Vec3 } from 'cc';
import { GamePhase } from '../core/GamePhase';
import type { GameModelSnapshot } from '../core/GameModel';
import { HoopSide } from '../core/HoopSide';
import { paintSolidRect } from './uiPaint';

const TIMER_FILL_OK = new Color(80, 180, 255, 255);
const TIMER_FILL_WARN = new Color(255, 90, 90, 255);
const SCORE_POP_PERFECT = new Color(120, 255, 175, 255);
const SCORE_POP_NORMAL = new Color(255, 252, 235, 255);

const MENU_PULSE_HALF_SEC = 0.5;
const MENU_TEXT_UP = 1.042;
const MENU_TEXT_DOWN = 0.978;
const MENU_BALL_UP = 1.06;
const MENU_BALL_DOWN = 0.965;

const TRY_AGAIN_PULSE_HALF = 0.45;
const TRY_AGAIN_UP = 1.06;
const TRY_AGAIN_DOWN = 0.97;

/** Зависимости презентера: один объект вместо длинного списка аргументов конструктора. */
export interface GamePresenterDeps {
  menuRoot: Node;
  gameOverRoot: Node;
  tutorialLabel: Label | null;
  menuTitleLabel: Label | null;
  introTapLabel: Label | null;
  scoreLabel: Label | null;
  menuBestLabel: Label | null;
  overScoreLabel: Label | null;
  overBestLabel: Label | null;
  timerBarGraphics: Graphics | null;
  timerBarUi: UITransform | null;
  timerFullWidth: number;
  timerRoot: Node | null;
  hoopNode: Node;
  ballNode: Node;
  /** Родитель тени+«TRY AGAIN» на Game Over (пульс только на нём). */
  tryAgainPulseHolder?: Node | null;
}

type PulseBase = Vec3 | null;

/** Отображение: реакция на снимок модели и координаты объектов (без правил игры). */
export class GamePresenter {
  private menuTitlePulseBase: PulseBase = null;
  private menuBestPulseBase: PulseBase = null;
  private introTapPulseBase: PulseBase = null;
  private ballMenuPulseBase: PulseBase = null;
  private introVisualLock = false;
  private introCompleteCb: (() => void) | null = null;
  private hoopFaceSign: number | null = null;
  private hoopRecoil = new Vec3(0, 0, 0);
  private lastSyncedHoopSide: HoopSide | null = null;
  private lastScoreForFx = 0;
  private lastPhase: GamePhase | null = null;
  private tryAgainPulseBase: Vec3 | null = null;

  private readonly menuRoot: Node;
  private readonly gameOverRoot: Node;
  private readonly tutorialLabel: Label | null;
  private readonly menuTitleLabel: Label | null;
  private readonly introTapLabel: Label | null;
  private readonly scoreLabel: Label | null;
  private readonly menuBestLabel: Label | null;
  private readonly overScoreLabel: Label | null;
  private readonly overBestLabel: Label | null;
  private readonly timerBarGraphics: Graphics | null;
  private readonly timerBarUi: UITransform | null;
  private readonly timerFullWidth: number;
  private readonly timerRoot: Node | null;
  private readonly hoopNode: Node;
  private readonly ballNode: Node;
  private readonly tryAgainPulseHolder: Node | null;

  constructor(deps: GamePresenterDeps) {
    this.menuRoot = deps.menuRoot;
    this.gameOverRoot = deps.gameOverRoot;
    this.tutorialLabel = deps.tutorialLabel;
    this.menuTitleLabel = deps.menuTitleLabel;
    this.introTapLabel = deps.introTapLabel;
    this.scoreLabel = deps.scoreLabel;
    this.menuBestLabel = deps.menuBestLabel;
    this.overScoreLabel = deps.overScoreLabel;
    this.overBestLabel = deps.overBestLabel;
    this.timerBarGraphics = deps.timerBarGraphics;
    this.timerBarUi = deps.timerBarUi;
    this.timerFullWidth = deps.timerFullWidth;
    this.timerRoot = deps.timerRoot;
    this.hoopNode = deps.hoopNode;
    this.ballNode = deps.ballNode;
    this.tryAgainPulseHolder = deps.tryAgainPulseHolder ?? null;
  }

  invalidateHoopFacing(): void {
    this.hoopFaceSign = null;
    this.hoopRecoil.set(0, 0, 0);
    this.lastSyncedHoopSide = null;
  }

  cancelRoundEnterIntro(): void {
    this.introCompleteCb = null;
    if (!this.introVisualLock) return;
    this.introVisualLock = false;
    Tween.stopAllByTarget(this.ballNode);
    Tween.stopAllByTarget(this.hoopNode);
  }

  playRoundEnterIntro(
    hoopEnd: Vec3,
    side: HoopSide,
    slidePx: number,
    onComplete?: () => void,
  ): void {
    this.cancelRoundEnterIntro();
    this.introVisualLock = true;
    this.introCompleteCb = onComplete ?? null;

    Tween.stopAllByTarget(this.ballNode);
    Tween.stopAllByTarget(this.hoopNode);

    const wantFace = side === HoopSide.Right ? 1 : -1;
    this.hoopFaceSign = wantFace;
    const hsz = this.hoopNode.scale.z;
    this.hoopNode.setScale(wantFace, 1, hsz);
    this.hoopRecoil.set(0, 0, 0);
    this.hoopNode.active = true;

    const offX = side === HoopSide.Right ? -slidePx : slidePx;
    this.hoopNode.setPosition(hoopEnd.x + offX, hoopEnd.y, hoopEnd.z);

    this.ballNode.setPosition(0, 0, 0);
    this.ballNode.angle = 0;
    const bz = this.ballNode.scale.z;
    this.ballNode.setScale(0.88, 0.88, bz);

    let doneCount = 0;
    const tryFinish = (): void => {
      doneCount++;
      if (doneCount < 2) return;
      this.introVisualLock = false;
      const cb = this.introCompleteCb;
      this.introCompleteCb = null;
      cb?.();
    };

    tween(this.ballNode)
      .to(0.48, { scale: new Vec3(1, 1, bz) }, { easing: 'quadOut' })
      .call(tryFinish)
      .start();

    tween(this.hoopNode)
      .to(0.52, { position: new Vec3(hoopEnd.x, hoopEnd.y, hoopEnd.z) }, { easing: 'backOut' })
      .call(tryFinish)
      .start();
  }

  sync(snapshot: GameModelSnapshot, ballPos: Vec3, hoopPos: Vec3, ballAngleDeg: number): void {
    const playing = snapshot.phase === GamePhase.Playing;
    const menu = snapshot.phase === GamePhase.Menu;

    this.applyRootVisibility(snapshot);
    this.applyStaticLabels(snapshot);
    this.applyScoreAndTimer(snapshot, playing);
    this.applyIntroTapVisibility(menu);

    this.ballNode.active = true;
    this.hoopNode.active = playing;

    this.syncBallTransform(snapshot, menu, playing, ballPos, ballAngleDeg);
    this.syncHoopTransform(snapshot, playing, hoopPos);

    const nowGo = snapshot.phase === GamePhase.GameOver;
    const wasGo = this.lastPhase === GamePhase.GameOver;
    if (nowGo && !wasGo) this.startTryAgainPulse();
    if (!nowGo && wasGo) this.stopTryAgainPulse();
    this.lastPhase = snapshot.phase;
  }

  private applyRootVisibility(snapshot: GameModelSnapshot): void {
    this.menuRoot.active = snapshot.phase === GamePhase.Menu;
    this.gameOverRoot.active = snapshot.phase === GamePhase.GameOver;
  }

  private applyStaticLabels(snapshot: GameModelSnapshot): void {
    this.setStyledLabelString(this.menuBestLabel, `Best: ${snapshot.bestScore}`);
    this.setStyledLabelString(this.overScoreLabel, `Score: ${snapshot.score}`);
    this.setStyledLabelString(this.overBestLabel, `Best: ${snapshot.bestScore}`);
  }

  /** Текст + такая же строка на слое тени (как в makeStyledMenuLabel). */
  private setStyledLabelString(lab: Label | null, value: string): void {
    if (!lab) return;
    lab.string = value;
    const shadow = lab.node.parent?.getChildByName('shadow');
    const shadowLab = shadow?.getComponent(Label);
    if (shadowLab) shadowLab.string = value;
  }

  private applyScoreAndTimer(snapshot: GameModelSnapshot, playing: boolean): void {
    if (this.scoreLabel) {
      const scoreBlock = this.scoreLabel.node.parent;
      const styledScore = scoreBlock?.getChildByName('shadow');
      if (styledScore && scoreBlock) {
        scoreBlock.active = playing;
      } else {
        this.scoreLabel.node.active = playing;
      }
      if (playing) {
        this.setStyledLabelString(this.scoreLabel, `${snapshot.score}`);
        if (snapshot.score > this.lastScoreForFx) {
          this.playScoreGainFx(snapshot.score - this.lastScoreForFx);
        }
        this.lastScoreForFx = snapshot.score;
      } else {
        this.lastScoreForFx = snapshot.score;
      }
    }

    if (this.timerRoot) {
      this.timerRoot.active = playing && snapshot.timerActive;
    }

    if (this.timerBarGraphics && this.timerBarUi && snapshot.timerActive && playing) {
      const ratio = Math.max(0, Math.min(1, snapshot.timerRemaining / snapshot.timerMax));
      this.timerBarUi.width = this.timerFullWidth * ratio;
      const fill = snapshot.timerRemaining <= 1.5 ? TIMER_FILL_WARN : TIMER_FILL_OK;
      paintSolidRect(this.timerBarGraphics, this.timerBarUi, fill);
    }
  }

  private applyIntroTapVisibility(menu: boolean): void {
    const introHolder = this.introTapLabel?.node.parent;
    if (introHolder) {
      introHolder.active = menu;
    } else if (this.introTapLabel) {
      this.introTapLabel.node.active = menu;
    }
  }

  /**
   * Локальные координаты относительно __AUTO_UI__ (якорь 0.5,0.5): совпадают с игровой системой.
   */
  private syncBallTransform(
    snapshot: GameModelSnapshot,
    menu: boolean,
    playing: boolean,
    ballPos: Vec3,
    ballAngleDeg: number,
  ): void {
    if (snapshot.phase !== GamePhase.Menu && !playing && snapshot.phase !== GamePhase.GameOver) {
      return;
    }
    if (menu) {
      this.ballNode.setPosition(0, 0, 0);
      this.ballNode.angle = 0;
    } else if (playing || !this.introVisualLock) {
      this.ballNode.setPosition(ballPos.x, ballPos.y, ballPos.z);
      this.ballNode.angle = ballAngleDeg;
    }
  }

  private syncHoopTransform(
    snapshot: GameModelSnapshot,
    playing: boolean,
    hoopPos: Vec3,
  ): void {
    if (
      snapshot.phase !== GamePhase.Menu &&
      playing !== true &&
      snapshot.phase !== GamePhase.GameOver
    ) {
      return;
    }

    if (playing) {
      if (this.lastSyncedHoopSide !== null && this.lastSyncedHoopSide !== snapshot.hoop.side) {
        this.hoopRecoil.set(0, 0, 0);
      }
      this.lastSyncedHoopSide = snapshot.hoop.side;

      const wantFace = snapshot.hoop.side === HoopSide.Right ? 1 : -1;
      const sy = Math.abs(this.hoopNode.scale.y) || 1;
      let mag = Math.abs(this.hoopNode.scale.x);
      if (mag < 0.05) mag = 1;
      const curSign = Math.sign(this.hoopNode.scale.x || wantFace);
      if (curSign !== wantFace || this.hoopFaceSign !== wantFace) {
        this.hoopFaceSign = wantFace;
        this.hoopNode.setScale(wantFace * mag, sy, this.hoopNode.scale.z);
      }
      if (!this.introVisualLock) {
        const hx = hoopPos.x + this.hoopRecoil.x;
        const hy = hoopPos.y + this.hoopRecoil.y;
        this.hoopNode.setPosition(hx, hy, hoopPos.z);
        this.hoopRecoil.multiplyScalar(0.76);
        if (Math.abs(this.hoopRecoil.x) < 0.35 && Math.abs(this.hoopRecoil.y) < 0.35) {
          this.hoopRecoil.set(0, 0, 0);
        }
      }
    } else {
      this.lastSyncedHoopSide = null;
    }
  }

  pulseTutorial(active: boolean): void {
    const titleN = this.menuTitleLabel?.node.parent ?? this.menuTitleLabel?.node;
    const bestN = this.menuBestLabel?.node.parent ?? this.menuBestLabel?.node;
    const introN = this.introTapLabel?.node.parent ?? this.introTapLabel?.node;
    const ballN = this.ballNode;
    const menuOn = active && this.menuRoot.active;

    const pulseTextBlock = (n: Node | null | undefined, base: PulseBase, saveBase: (v: Vec3) => void): void => {
      if (!n) return;
      Tween.stopAllByTarget(n);
      if (!menuOn) {
        if (base) n.setScale(base);
        return;
      }
      const b = base ?? n.scale.clone();
      saveBase(b);
      const up = new Vec3(b.x * MENU_TEXT_UP, b.y * MENU_TEXT_UP, b.z);
      const down = new Vec3(b.x * MENU_TEXT_DOWN, b.y * MENU_TEXT_DOWN, b.z);
      tween(n)
        .repeatForever(
          tween(n).to(MENU_PULSE_HALF_SEC, { scale: up }).to(MENU_PULSE_HALF_SEC, { scale: down }),
        )
        .start();
    };

    pulseTextBlock(titleN, this.menuTitlePulseBase, (v) => {
      this.menuTitlePulseBase = v;
    });
    pulseTextBlock(bestN, this.menuBestPulseBase, (v) => {
      this.menuBestPulseBase = v;
    });
    pulseTextBlock(introN, this.introTapPulseBase, (v) => {
      this.introTapPulseBase = v;
    });

    const tut = this.tutorialLabel?.node;
    if (tut) {
      Tween.stopAllByTarget(tut);
      tut.active = false;
    }

    Tween.stopAllByTarget(ballN);
    if (!menuOn) {
      if (this.ballMenuPulseBase) ballN.setScale(this.ballMenuPulseBase);
      else ballN.setScale(1, 1, 1);
    } else {
      if (!this.ballMenuPulseBase) this.ballMenuPulseBase = ballN.scale.clone();
      const b = this.ballMenuPulseBase!;
      const up = new Vec3(b.x * MENU_BALL_UP, b.y * MENU_BALL_UP, b.z);
      const down = new Vec3(b.x * MENU_BALL_DOWN, b.y * MENU_BALL_DOWN, b.z);
      tween(ballN)
        .repeatForever(
          tween(ballN).to(MENU_PULSE_HALF_SEC, { scale: up }).to(MENU_PULSE_HALF_SEC, { scale: down }),
        )
        .start();
    }
  }

  kickHoopRecoil(strength: number, dirX: number): void {
    if (strength < 0.07) return;
    const f = this.hoopFaceSign ?? 1;
    const sx = (dirX >= 0 ? 1 : -1) * strength * 6 * f;
    const sy = -strength * 3.5;
    this.hoopRecoil.x += sx;
    this.hoopRecoil.y += sy;
  }

  private playScoreGainFx(delta: number): void {
    const scoreNode = this.scoreLabel?.node;
    if (!scoreNode || !scoreNode.active) return;

    Tween.stopAllByTarget(scoreNode);
    const sz = scoreNode.scale.z;
    tween(scoreNode)
      .to(0.07, { scale: new Vec3(1.22, 1.22, sz) })
      .to(0.14, { scale: new Vec3(0.96, 0.96, sz) })
      .to(0.1, { scale: new Vec3(1, 1, sz) })
      .start();

    const pop = new Node('ScoreGain');
    pop.layer = scoreNode.layer;
    pop.setParent(scoreNode);
    pop.setPosition(72, 18, 0);
    const tr = pop.addComponent(UITransform);
    tr.setContentSize(140, 52);
    const lab = pop.addComponent(Label);
    lab.string = `+${delta}`;
    lab.fontSize = delta >= 2 ? 38 : 32;
    lab.isBold = true;
    lab.horizontalAlign = Label.HorizontalAlign.CENTER;
    lab.verticalAlign = Label.VerticalAlign.CENTER;
    lab.color = (delta >= 2 ? SCORE_POP_PERFECT : SCORE_POP_NORMAL).clone();
    const op = pop.addComponent(UIOpacity);
    op.opacity = 255;
    Tween.stopAllByTarget(pop);
    Tween.stopAllByTarget(op);
    tween(pop)
      .by(0.62, { position: new Vec3(0, 48, 0) }, { easing: 'quadOut' })
      .start();
    tween(op)
      .delay(0.12)
      .to(0.52, { opacity: 0 })
      .call(() => pop.destroy())
      .start();
  }

  private startTryAgainPulse(): void {
    const n = this.tryAgainPulseHolder;
    if (!n) return;
    Tween.stopAllByTarget(n);
    if (!this.tryAgainPulseBase) this.tryAgainPulseBase = n.scale.clone();
    const b = this.tryAgainPulseBase!;
    const up = new Vec3(b.x * TRY_AGAIN_UP, b.y * TRY_AGAIN_UP, b.z);
    const down = new Vec3(b.x * TRY_AGAIN_DOWN, b.y * TRY_AGAIN_DOWN, b.z);
    tween(n)
      .repeatForever(
        tween(n).to(TRY_AGAIN_PULSE_HALF, { scale: up }).to(TRY_AGAIN_PULSE_HALF, { scale: down }),
      )
      .start();
  }

  private stopTryAgainPulse(): void {
    const n = this.tryAgainPulseHolder;
    if (!n) return;
    Tween.stopAllByTarget(n);
    if (this.tryAgainPulseBase) n.setScale(this.tryAgainPulseBase);
    else n.setScale(1, 1, 1);
  }

  flashHoop(): void {
    if (this.introVisualLock) return;
    const n = this.hoopNode;
    Tween.stopAllByTarget(n);
    const f = this.hoopFaceSign ?? 1;
    const sz = n.scale.z;
    tween(n)
      .to(0.06, { scale: new Vec3(f * 1.2, 1.2, sz) })
      .to(0.12, { scale: new Vec3(f, 1, sz) })
      .start();
    const op = n.getComponent(UIOpacity);
    if (op) {
      Tween.stopAllByTarget(op);
      tween(op).to(0.08, { opacity: 160 }).to(0.15, { opacity: 255 }).start();
    }
  }
}

import { GamePhase } from './GamePhase';
import { HoopSide } from './HoopSide';

export interface HoopState {
  side: HoopSide;
  /** Нормализованная высота центра корзины [0–1] от низа игровой зоны до верха (с учётом UI) */
  normalizedY: number;
}

export interface GameModelSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  timerActive: boolean;
  timerRemaining: number;
  timerMax: number;
  tutorialRound: boolean;
  hoop: HoopState;
  /** Подряд идеальных попаданий (без касания обода). */
  perfectStreak: number;
  /** Хвост дыма при серии чистых попаданий (без обода) ≥ порога. */
  smokeTrailActive: boolean;
}

/** Чистая модель правил без привязки к движку */
export class GameModel {
  readonly timerDuration = 5;
  readonly timerWarningThreshold = 1.5;

  /** После стольких очков корзина медленно качается по Y. */
  static readonly MOVING_HOOP_MIN_SCORE = 10;
  /** Столько чистых попаданий подряд — включается дым за мячом. */
  static readonly PERFECT_STREAK_FOR_SMOKE = 3;

  private static readonly HOOP_OSC_AMPLITUDE = 0.07;
  private static readonly HOOP_OSC_SPEED = 1.18;
  private static readonly HOOP_Y_CLAMP_LO = 0.52;
  private static readonly HOOP_Y_CLAMP_HI = 0.92;

  private _phase: GamePhase = GamePhase.Menu;
  private _score = 0;
  private _bestScore = 0;
  private _timerActive = false;
  private _timerRemaining = 5;
  private _tutorialRound = true;
  private _hoop: HoopState = { side: HoopSide.Right, normalizedY: 0.74 };
  private _perfectStreak = 0;
  private _hoopOscillationBase = 0.74;
  private _hoopOscillationPhase = 0;

  get phase(): GamePhase {
    return this._phase;
  }

  get score(): number {
    return this._score;
  }

  get bestScore(): number {
    return this._bestScore;
  }

  get timerActive(): boolean {
    return this._timerActive;
  }

  get timerRemaining(): number {
    return this._timerRemaining;
  }

  get tutorialRound(): boolean {
    return this._tutorialRound;
  }

  get hoop(): Readonly<HoopState> {
    return this._hoop;
  }

  get perfectStreak(): number {
    return this._perfectStreak;
  }

  snapshot(): GameModelSnapshot {
    return {
      phase: this._phase,
      score: this._score,
      bestScore: this._bestScore,
      timerActive: this._timerActive,
      timerRemaining: this._timerRemaining,
      timerMax: this.timerDuration,
      tutorialRound: this._tutorialRound,
      hoop: { ...this._hoop },
      perfectStreak: this._perfectStreak,
      smokeTrailActive:
        this._phase === GamePhase.Playing &&
        this._perfectStreak >= GameModel.PERFECT_STREAK_FOR_SMOKE,
    };
  }

  /** Переход А → Б */
  startFromMenu(): void {
    if (this._phase !== GamePhase.Menu) return;
    this._phase = GamePhase.Playing;
    this._hoopOscillationBase = this._hoop.normalizedY;
  }

  /**
   * После попадания: +2 за идеальное (без касания обода), иначе +1; сброс серии идеальных при обычном.
   * Смена корзины, при необходимости таймер.
   */
  onBasketScored(perfect: boolean): void {
    this._score += perfect ? 2 : 1;
    if (perfect) this._perfectStreak += 1;
    else this._perfectStreak = 0;

    if (this._tutorialRound) {
      this._tutorialRound = false;
      this._timerActive = true;
      this._timerRemaining = this.timerDuration;
    } else {
      this._timerRemaining = this.timerDuration;
    }
    this.teleportHoopToNextSpot();
  }

  /** Качание высоты корзины после порога очков (только Playing). */
  tickHoopOscillation(dt: number): void {
    if (this._phase !== GamePhase.Playing) return;
    if (this._score < GameModel.MOVING_HOOP_MIN_SCORE) return;
    this._hoopOscillationPhase += dt * GameModel.HOOP_OSC_SPEED;
    const off = Math.sin(this._hoopOscillationPhase) * GameModel.HOOP_OSC_AMPLITUDE;
    const ny = this._hoopOscillationBase + off;
    const clamped = Math.max(
      GameModel.HOOP_Y_CLAMP_LO,
      Math.min(GameModel.HOOP_Y_CLAMP_HI, ny),
    );
    this._hoop = { ...this._hoop, normalizedY: clamped };
  }

  /** Каждый кадр */
  tickTimer(deltaTime: number): boolean {
    if (!this._timerActive || this._phase !== GamePhase.Playing) return false;
    this._timerRemaining -= deltaTime;
    if (this._timerRemaining <= 0) {
      this._timerRemaining = 0;
      this.endGame();
      return true;
    }
    return false;
  }

  endGame(): void {
    if (this._phase !== GamePhase.Playing) return;
    this._phase = GamePhase.GameOver;
    if (this._score > this._bestScore) this._bestScore = this._score;
  }

  /** Кнопка TRY AGAIN */
  resetToMenu(): void {
    this._phase = GamePhase.Menu;
    this._score = 0;
    this._timerActive = false;
    this._timerRemaining = this.timerDuration;
    this._tutorialRound = true;
    this._perfectStreak = 0;
    this._hoopOscillationPhase = 0;
    this._hoopOscillationBase = 0.74;
    this._hoop = { side: HoopSide.Right, normalizedY: 0.74 };
  }

  /** Восстановить рекорд из хранилища при старте приложения */
  seedBestScore(fromDisk: number): void {
    const n = Math.floor(fromDisk);
    if (n > this._bestScore) this._bestScore = n;
  }

  setHoopPlacement(side: HoopSide, normalizedY: number): void {
    this._hoop = { side, normalizedY };
  }

  /**
   * Одно присваивание: другая сторона экрана + новая высота. Без анимации в модели —
   * визуальный «прыжок» задаётся в GamePresenter.sync по снимку.
   */
  private teleportHoopToNextSpot(): void {
    const nextSide = this._hoop.side === HoopSide.Left ? HoopSide.Right : HoopSide.Left;
    const minY = 0.56;
    const maxY = 0.9;
    const normalizedY = minY + Math.random() * (maxY - minY);
    this._hoop = { side: nextSide, normalizedY };
    this._hoopOscillationBase = normalizedY;
  }
}

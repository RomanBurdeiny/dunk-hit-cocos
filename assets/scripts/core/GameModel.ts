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
}

/** Чистая модель правил без привязки к движку */
export class GameModel {
  readonly timerDuration = 5;
  readonly timerWarningThreshold = 1.5;

  private _phase: GamePhase = GamePhase.Menu;
  private _score = 0;
  private _bestScore = 0;
  private _timerActive = false;
  private _timerRemaining = 5;
  private _tutorialRound = true;
  private _hoop: HoopState = { side: HoopSide.Right, normalizedY: 0.55 };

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
    };
  }

  /** Переход А → Б */
  startFromMenu(): void {
    if (this._phase !== GamePhase.Menu) return;
    this._phase = GamePhase.Playing;
  }

  /** После первого попадания: смена корзины, при необходимости старт таймера */
  onBasketScored(): void {
    this._score += 1;
    if (this._tutorialRound) {
      this._tutorialRound = false;
      this._timerActive = true;
      this._timerRemaining = this.timerDuration;
    } else {
      this._timerRemaining = this.timerDuration;
    }
    this.flipHoopRandomHeight();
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
    this._hoop = { side: HoopSide.Right, normalizedY: 0.55 };
  }

  /** Восстановить рекорд из хранилища при старте приложения */
  seedBestScore(fromDisk: number): void {
    const n = Math.floor(fromDisk);
    if (n > this._bestScore) this._bestScore = n;
  }

  setHoopPlacement(side: HoopSide, normalizedY: number): void {
    this._hoop = { side, normalizedY };
  }

  private flipHoopRandomHeight(): void {
    const nextSide = this._hoop.side === HoopSide.Left ? HoopSide.Right : HoopSide.Left;
    const minY = 0.28;
    const maxY = 0.72;
    const normalizedY = minY + Math.random() * (maxY - minY);
    this._hoop = { side: nextSide, normalizedY };
  }
}

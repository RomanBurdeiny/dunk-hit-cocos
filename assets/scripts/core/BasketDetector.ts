import type { BallPhysics } from './BallPhysics';
import { RIM_OPEN_HALF } from './hoopDimensions';

export interface HoopHitBox {
  /** Центр узла кольца (позиция hoopNode), совпадает с якорем спрайта. */
  anchorX: number;
  /**
   * Центр проёма обода по X — коллизии обода, «сквозной» коридор и засчёт.
   * Обычно anchorX + смещение арта (см. HOOP_RIM_OFFSET_FROM_ANCHOR_X).
   */
  rimCenterX: number;
  centerY: number;
  halfWidth: number;
  halfHeight: number;
}

/** Небольшой отступ от геометрического проёма — засчёт чуть уже полного RIM_OPEN_HALF. */
const SCORE_OPEN_INSET = 6;

/**
 * Детектор однократного засчёта: пересечение горизонтальной плоскости «створа»
 * сверху вниз, центр мяча в пределах проёма, движение вниз.
 */
export class BasketDetector {
  private armed = true;

  get isArmed(): boolean {
    return this.armed;
  }

  reset(): void {
    this.armed = true;
  }

  /**
   * true, если в этом кадре засчитано попадание.
   * prevY / yAfterSteer / xAfterSteer / vyAfterSteer — до resolve с кольцом, чтобы отскок не ломал детект.
   */
  tryScore(
    _ball: BallPhysics,
    hoop: HoopHitBox,
    prevY: number,
    yAfterSteer: number,
    xAfterSteer: number,
    vyAfterSteer: number,
  ): boolean {
    if (!this.armed) return false;
    if (vyAfterSteer >= 0) return false;

    const { rimCenterX: cx, centerY: cy, halfHeight: hh } = hoop;
    /** Ниже линии обода (см. HoopCollision rimY = cy + 0.5·hh): сетка / засчёт. */
    const planeY = cy + hh * 0.28;
    const openHalf = RIM_OPEN_HALF - SCORE_OPEN_INSET;
    if (!(prevY > planeY && yAfterSteer <= planeY)) return false;
    if (Math.abs(xAfterSteer - cx) > openHalf) return false;

    this.armed = false;
    return true;
  }

  /**
   * Вызывать, когда мяч ушёл выше корзины или далеко в сторону — готовим следующий бросок.
   * @returns true, если детектор снова готов к новому броску (можно сбрасывать флаги попытки).
   */
  releaseIfClear(ball: BallPhysics, hoop: HoopHitBox, margin = 40): boolean {
    if (this.armed) return false;
    const above = ball.y > hoop.centerY + hoop.halfHeight + margin;
    const aside = Math.abs(ball.x - hoop.anchorX) > hoop.halfWidth + margin * 2;
    if (above || aside) {
      this.armed = true;
      return true;
    }
    return false;
  }
}

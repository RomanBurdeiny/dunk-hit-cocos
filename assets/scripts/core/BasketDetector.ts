import type { BallPhysics } from './BallPhysics';

export interface HoopHitBox {
  /** Центр корзины по X */
  centerX: number;
  centerY: number;
  halfWidth: number;
  halfHeight: number;
}

/**
 * Детектор однократного засчёта попадания: центр мяча попадает в зону «кольца»,
 * движение вниз (заброс).
 */
export class BasketDetector {
  private armed = true;

  reset(): void {
    this.armed = true;
  }

  /** true, если в этом кадре засчитано попадание */
  tryScore(ball: BallPhysics, hoop: HoopHitBox): boolean {
    if (!this.armed) return false;
    if (ball.vy >= 0) return false;

    const dx = Math.abs(ball.x - hoop.centerX);
    const dy = Math.abs(ball.y - hoop.centerY);
    if (dx > hoop.halfWidth || dy > hoop.halfHeight) return false;

    this.armed = false;
    return true;
  }

  /** Вызывать, когда мяч ушёл выше корзины или далеко в сторону — готовим следующий бросок */
  releaseIfClear(ball: BallPhysics, hoop: HoopHitBox, margin = 40): void {
    if (this.armed) return;
    const above = ball.y > hoop.centerY + hoop.halfHeight + margin;
    const aside = Math.abs(ball.x - hoop.centerX) > hoop.halfWidth + margin * 2;
    if (above || aside) this.armed = true;
  }
}

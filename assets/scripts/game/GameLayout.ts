import type { HoopHitBox } from '../core/BasketDetector';
import type { WorldBounds } from '../core/BallPhysics';
import { HoopSide } from '../core/HoopSide';

/** Геометрия игровой зоны из размера видимой области (адаптив). */
export class GameLayout {
  constructor(
    readonly width: number,
    readonly height: number,
    readonly uiTopReserve: number,
    readonly uiBottomReserve: number,
  ) {}

  get playTop(): number {
    return this.height / 2 - this.uiTopReserve;
  }

  get playBottom(): number {
    return -this.height / 2 + this.uiBottomReserve;
  }

  get playHeight(): number {
    return this.playTop - this.playBottom;
  }

  get floorY(): number {
    return this.playBottom + 40;
  }

  ballStartX(): number {
    return 0;
  }

  ballStartY(): number {
    return this.floorY + 28;
  }

  hoopX(side: HoopSide): number {
    const m = 140;
    return side === HoopSide.Right ? this.width / 2 - m : -this.width / 2 + m;
  }

  hoopYFromNormalized(n: number): number {
    return this.playBottom + n * this.playHeight;
  }

  hoopHitBox(side: HoopSide, normalizedY: number): HoopHitBox {
    const cx = this.hoopX(side);
    const cy = this.hoopYFromNormalized(normalizedY);
    return {
      centerX: cx,
      centerY: cy,
      halfWidth: 55,
      halfHeight: 62,
    };
  }

  worldBounds(): WorldBounds {
    return {
      left: -this.width / 2 + 36,
      right: this.width / 2 - 36,
      floorY: this.floorY,
    };
  }
}

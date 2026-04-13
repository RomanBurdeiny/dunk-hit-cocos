import type { BallPhysics, WorldBounds } from '../core/BallPhysics';
import type { HoopHitBox } from '../core/BasketDetector';
import {
  HOOP_HIT_HALF_HEIGHT,
  HOOP_HIT_HALF_WIDTH,
  HOOP_RIM_OFFSET_FROM_ANCHOR_X,
} from '../core/hoopDimensions';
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
    const m = Math.min(160, Math.max(88, this.width * 0.19));
    return side === HoopSide.Right ? this.width / 2 - m : -this.width / 2 + m;
  }

  /**
   * Горизонталь тапа / полёта: «точка» за краем поля со стороны кольца,
   * чтобы dx и импульс всегда были влево (Left) или вправо (Right), пока мяч в зоне.
   */
  hoopEdgeSteerTargetX(side: HoopSide): number {
    const b = this.worldBounds();
    const past = 280;
    return side === HoopSide.Right ? b.right + past : b.left - past;
  }

  hoopYFromNormalized(n: number): number {
    return this.playBottom + n * this.playHeight;
  }

  hoopHitBox(side: HoopSide, normalizedY: number): HoopHitBox {
    const anchorX = this.hoopX(side);
    const cy = this.hoopYFromNormalized(normalizedY);
    /** К центру поля: Right — проём левее якоря; Left — проём правее якоря. */
    const rimDx = HOOP_RIM_OFFSET_FROM_ANCHOR_X * (side === HoopSide.Right ? -1 : 1);
    return {
      anchorX,
      rimCenterX: anchorX + rimDx,
      centerY: cy,
      halfWidth: HOOP_HIT_HALF_WIDTH,
      halfHeight: HOOP_HIT_HALF_HEIGHT,
    };
  }

  worldBounds(): WorldBounds {
    return {
      left: -this.width / 2 + 36,
      right: this.width / 2 - 36,
      floorY: this.floorY,
    };
  }

  /** Горизонтальный «туннель»: вышел за край — тот же Y, X с противоположной стороны поля. */
  wrapWorldX(x: number): number {
    const b = this.worldBounds();
    const span = b.right - b.left;
    if (!(span > 0)) return x;
    let nx = x;
    while (nx < b.left) nx += span;
    while (nx > b.right) nx -= span;
    return nx;
  }

  /** После смены размера экрана: мяч остаётся в допустимой полосе X и не ниже пола. */
  clampBallToPlayBounds(ball: BallPhysics, screenWrap: boolean): void {
    const b = this.worldBounds();
    if (screenWrap) {
      ball.x = this.wrapWorldX(ball.x);
    } else {
      ball.x = Math.min(b.right, Math.max(b.left, ball.x));
    }
    if (ball.y < b.floorY) ball.y = b.floorY;
  }
}

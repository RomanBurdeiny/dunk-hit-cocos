export interface WorldBounds {
  left: number;
  right: number;
  floorY: number;
}

export interface BallPhysicsConfig {
  gravity?: number;
  jumpVy?: number;
  maxAdditionalVx?: number;
  wallBounceRetain?: number;
  minBounceVy?: number;
  /** Бонус: телепорт на противоположный край */
  screenWrap?: boolean;
}

const DEFAULTS: Required<BallPhysicsConfig> = {
  gravity: -3200,
  jumpVy: 1000,
  maxAdditionalVx: 520,
  wallBounceRetain: 0.92,
  minBounceVy: 110,
  screenWrap: false,
};

/** Физика мяча без привязки к Cocos (тестируемая, KISS). */
export class BallPhysics {
  vx = 0;
  vy = 0;

  private cfg: Required<BallPhysicsConfig>;
  private airPeakY: number;
  private onFloor: boolean;

  constructor(public x: number, public y: number, floorY: number, config?: BallPhysicsConfig) {
    this.cfg = { ...DEFAULTS, ...config };
    this.airPeakY = floorY;
    this.onFloor = true;
  }

  setScreenWrap(enabled: boolean): void {
    this.cfg.screenWrap = enabled;
  }

  tapToward(targetX: number): void {
    const dx = targetX - this.x;
    const sign = dx === 0 ? (this.vx >= 0 ? 1 : -1) : Math.sign(dx);
    const t = Math.min(1, Math.abs(dx) / 420);
    const addVx = sign * this.cfg.maxAdditionalVx * (0.3 + 0.7 * t);
    this.vx = this.vx * 0.22 + addVx;
    this.vy = Math.max(this.vy, 0) + this.cfg.jumpVy;
    this.onFloor = false;
    if (this.y <= this.airPeakY + 1) this.airPeakY = this.y;
  }

  step(dt: number, bounds: WorldBounds): void {
    this.vy += this.cfg.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.cfg.screenWrap) {
      const w = bounds.right - bounds.left;
      if (this.x < bounds.left) this.x += w;
      else if (this.x > bounds.right) this.x -= w;
    } else {
      if (this.x < bounds.left) {
        this.x = bounds.left;
        this.vx = -this.vx * this.cfg.wallBounceRetain;
      } else if (this.x > bounds.right) {
        this.x = bounds.right;
        this.vx = -this.vx * this.cfg.wallBounceRetain;
      }
    }

    if (this.y > bounds.floorY + 0.5) {
      this.onFloor = false;
      this.airPeakY = Math.max(this.airPeakY, this.y);
    }

    if (this.y <= bounds.floorY) {
      this.y = bounds.floorY;
      if (!this.onFloor && this.vy < 0) {
        const peakH = Math.max(0, this.airPeakY - bounds.floorY);
        const e = Math.min(0.88, 0.36 + Math.min(0.48, peakH / 950));
        this.vy = -this.vy * e;
        if (Math.abs(this.vy) < this.cfg.minBounceVy) {
          this.vy = 0;
          this.onFloor = true;
        }
        this.airPeakY = bounds.floorY;
      } else if (this.vy <= 0) {
        this.vy = 0;
        this.onFloor = true;
        this.airPeakY = bounds.floorY;
      }
    }
  }

  reset(x: number, y: number, floorY: number): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.airPeakY = floorY;
    this.onFloor = true;
  }
}

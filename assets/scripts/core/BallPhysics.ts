export interface WorldBounds {
  left: number;
  right: number;
  floorY: number;
}

export interface BallPhysicsConfig {
  gravity?: number;
  /** Вертикальный импульс каждого тапа (с текущей позиции). */
  jumpVy?: number;
  maxAdditionalVx?: number;
  wallBounceRetain?: number;
  minBounceVy?: number;
  screenWrap?: boolean;
}

const DEFAULTS: Required<BallPhysicsConfig> = {
  gravity: -3200,
  jumpVy: 700,
  maxAdditionalVx: 340,
  wallBounceRetain: 0.9,
  minBounceVy: 105,
  screenWrap: false,
};

/**
 * Аркадная физика мяча: цепочки тапов, гравитация, упругий пол с затуханием без ввода,
 * горизонталь к кольцу, границы / wrap.
 */
export class BallPhysics {
  vx = 0;
  vy = 0;

  floorImpactThisFrame = false;

  private cfg: Required<BallPhysicsConfig>;
  /** Высота пика текущего «прыжка» (с последнего тапа или отскока от пола). */
  private airPeakY: number;
  private onFloor: boolean;
  /** Сколько раз подряд отскочили от пола без нового тапа — затухание серии. */
  private floorBouncesWithoutTap = 0;

  constructor(public x: number, public y: number, floorY: number, config?: BallPhysicsConfig) {
    this.cfg = { ...DEFAULTS, ...config };
    this.airPeakY = floorY;
    this.onFloor = true;
  }

  setScreenWrap(enabled: boolean): void {
    this.cfg.screenWrap = enabled;
  }

  /**
   * Тап: новый восходящий импульс с текущей позиции; можно чейнить в полёте.
   * Горизонталь всегда усиливается в сторону кольца.
   */
  tapToward(targetX: number): void {
    this.floorBouncesWithoutTap = 0;
    const dx = targetX - this.x;
    const sign = dx === 0 ? (this.vx >= 0 ? 1 : -1) : Math.sign(dx);
    const dxCap = 320;
    const t = Math.min(1, Math.abs(dx) / dxCap);
    const addVx = sign * this.cfg.maxAdditionalVx * (0.38 + 0.42 * t);
    this.vx = this.vx * 0.35 + addVx;

    const carryUp = Math.max(this.vy, 0);
    this.vy = carryUp * 0.32 + this.cfg.jumpVy;
    this.onFloor = false;
    this.airPeakY = this.y;
  }

  /**
   * В воздухе подтягивает vx к направлению на кольцо (предсказуемая дуга под серию тапов).
   */
  applyAirSteerToX(targetX: number, dt: number, floorY: number): void {
    if (this.y <= floorY + 8) return;
    const dx = targetX - this.x;
    const steerCap = 220;
    const pullDx = Math.max(-steerCap, Math.min(steerCap, dx));
    const pull = 2.6 * pullDx * dt;
    this.vx += pull;
    const cap = this.cfg.maxAdditionalVx * 1.12;
    this.vx = Math.max(-cap, Math.min(cap, this.vx));
  }

  step(dt: number, bounds: WorldBounds): void {
    this.vy += this.cfg.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.cfg.screenWrap) {
      const w = bounds.right - bounds.left;
      if (w > 0) {
        while (this.x < bounds.left) this.x += w;
        while (this.x > bounds.right) this.x -= w;
      }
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
        if (peakH > 40) this.floorImpactThisFrame = true;

        const ePeak = Math.min(0.82, 0.34 + Math.min(0.46, peakH / 900));
        const chain = Math.pow(0.93, this.floorBouncesWithoutTap);
        const e = Math.max(0.38, ePeak * chain);

        this.vy = -this.vy * e;
        this.floorBouncesWithoutTap++;

        if (Math.abs(this.vy) < this.cfg.minBounceVy) {
          this.vy = 0;
          this.onFloor = true;
          this.floorBouncesWithoutTap = 0;
        }
        this.airPeakY = bounds.floorY;
      } else if (this.vy <= 0) {
        this.vy = 0;
        this.onFloor = true;
        this.floorBouncesWithoutTap = 0;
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
    this.floorImpactThisFrame = false;
    this.floorBouncesWithoutTap = 0;
  }

  consumeFloorImpact(): boolean {
    const v = this.floorImpactThisFrame;
    this.floorImpactThisFrame = false;
    return v;
  }
}

import type { BallPhysics } from '../core/BallPhysics';
import type { BasketDetector } from '../core/BasketDetector';
import { applyHoopCollisions, buildHoopGeometry, type HoopCollisionResult } from '../core/HoopCollision';
import { BALL_DIAMETER } from '../core/hoopDimensions';
import type { GameModel } from '../core/GameModel';
import type { GameLayout } from './GameLayout';

/** Коллизия с кольцом: сила и смещение мяча относительно центра проёма по X. */
export type HoopImpactHandler = (hitStrength: number, rimRelativeX: number) => void;

/** Результат одного шага физики в фазе Playing (до визуала и модели очков). */
export interface PlayingPhysicsOutcome {
  basket: boolean;
  /** Смысл только при `basket === true`. */
  perfect: boolean;
  floorDust?: { x: number; y: number };
}

/**
 * Интегрирование мяча, коллизии с кольцом, детектор корзины и пыль у пола.
 * `rimTouched` — «задевали обод в этой попытке до броска»: мутабельная обёртка.
 */
export function advancePlayingPhysics(
  dt: number,
  model: GameModel,
  layout: GameLayout,
  ball: BallPhysics,
  detector: BasketDetector,
  scratch: HoopCollisionResult,
  rimTouched: { current: boolean },
  screenWrap: boolean,
  onHoopImpact?: HoopImpactHandler,
): PlayingPhysicsOutcome {
  const radius = BALL_DIAMETER * 0.5;
  const bounds = layout.worldBounds();
  const prevY = ball.y;
  ball.step(dt, bounds);
  const edgeX = layout.hoopEdgeSteerTargetX(model.hoop.side);
  ball.applyAirSteerToX(edgeX, dt, bounds.floorY);
  const yAfterSteer = ball.y;
  const xAfterSteer = ball.x;
  const vyAfterSteer = ball.vy;
  const hoop = layout.hoopHitBox(model.hoop.side, model.hoop.normalizedY);

  applyHoopCollisions(
    ball,
    buildHoopGeometry(hoop, model.hoop.side, radius),
    model.hoop.side,
    radius,
    dt,
    scratch,
  );

  if (scratch.rimHit) {
    rimTouched.current = true;
  }
  if ((scratch.rimHit || scratch.boardHit) && onHoopImpact) {
    onHoopImpact(scratch.hitStrength, ball.x - hoop.rimCenterX);
  }
  if (detector.releaseIfClear(ball, hoop)) {
    rimTouched.current = false;
  }

  let basket = false;
  let perfect = false;
  if (detector.tryScore(ball, hoop, prevY, yAfterSteer, xAfterSteer, vyAfterSteer)) {
    perfect = !rimTouched.current;
    rimTouched.current = false;
    basket = true;
  }

  let floorDust: { x: number; y: number } | undefined;
  if (ball.consumeFloorImpact()) {
    const wx = screenWrap ? layout.wrapWorldX(ball.x) : ball.x;
    floorDust = { x: wx, y: ball.y - BALL_DIAMETER * 0.48 };
  }

  return { basket, perfect, floorDust };
}

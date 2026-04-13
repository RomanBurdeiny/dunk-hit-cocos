import type { BallPhysics } from '../core/BallPhysics';
import { BALL_DIAMETER } from '../core/hoopDimensions';

/** Приращение «каткового» угла мяча за кадр (градусы), вычитать из визуального spin. */
export function ballRollSpinStepDeg(ball: BallPhysics, dt: number): number {
  const radius = BALL_DIAMETER * 0.5;
  return (ball.vx / radius) * dt * (180 / Math.PI);
}

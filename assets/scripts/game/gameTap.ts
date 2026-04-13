import type { BallPhysics } from '../core/BallPhysics';
import type { HoopSide } from '../core/HoopSide';
import type { GameLayout } from './GameLayout';

const SPIN_KICK_DEG = 64;

/**
 * Тап в сторону кольца: импульс мяча и знак «удара» для вращения.
 * `burstWorldX` — позиция для VFX до изменения скорости (wrap по полю при необходимости).
 */
export function applyHoopDirectedTap(
  ball: BallPhysics,
  layout: GameLayout,
  hoopSide: HoopSide,
  screenWrap: boolean,
): { burstWorldX: number; spinKickSign: number } {
  const edgeX = layout.hoopEdgeSteerTargetX(hoopSide);
  const burstWorldX = screenWrap ? layout.wrapWorldX(ball.x) : ball.x;
  ball.tapToward(edgeX);
  const spinKickSign = Math.sign(edgeX - ball.x) || 1;
  return { burstWorldX, spinKickSign };
}

export function spinKickFromTapSign(sign: number): number {
  return sign * SPIN_KICK_DEG;
}

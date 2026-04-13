import type { BallPhysics } from './BallPhysics';
import type { HoopHitBox } from './BasketDetector';
import { RIM_OPEN_HALF } from './hoopDimensions';
import { HoopSide } from './HoopSide';

export interface Segment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Два участка обода по линии оранжевого кольца на спрайте (центр хитбокса = якорь кольца).
 */
export interface HoopGeometry {
  rimSegments: Segment2D[];
  backboard: Segment2D;
  /** Плоскость щита (x), для анти-застревания в углу щит–обод. */
  boardPlaneX: number;
  assistCenterY: number;
  rimCenterX: number;
  rimY: number;
  throughLaneHalf: number;
}

export interface HoopCollisionResult {
  rimHit: boolean;
  boardHit: boolean;
  hitStrength: number;
}

const BOARD_RESTITUTION = 0.5;
const FRICTION = 0.3;
const PENETRATION_SLOP = 0.45;
const POS_CORRECT_PERCENT = 0.72;
const RIM_SUBSTEPS = 2;
const RIM_PASSES_PER_SUB = 2;
const RIM_FRICTION_PER_PASS = 0.42;
const BOARD_PASSES = 3;
const SPEED_REF = 480;
const MAX_DV_RIM = 420;
const MAX_DV_BOARD = 380;
/** Минимальная скорость «от поверхности» после удара — не даём мячу залипать. */
const MIN_OUTBOUND_NORMAL = 38;
const STICK_PUSH = 52;

function clampDelta(
  ox: number,
  oy: number,
  nx: number,
  ny: number,
  maxDv: number,
): { x: number; y: number } {
  const dx = nx - ox;
  const dy = ny - oy;
  const m = Math.hypot(dx, dy);
  if (m <= maxDv) return { x: nx, y: ny };
  const s = maxDv / m;
  return { x: ox + dx * s, y: oy + dy * s };
}

function enforceOutbound(ball: BallPhysics, nx: number, ny: number, minN: number): void {
  let vn = ball.vx * nx + ball.vy * ny;
  if (vn < minN) {
    const add = minN - vn;
    ball.vx += add * nx;
    ball.vy += add * ny;
  }
}

function recordHit(result: HoopCollisionResult | undefined, rim: boolean, board: boolean, vn: number): void {
  if (!result) return;
  if (rim) result.rimHit = true;
  if (board) result.boardHit = true;
  const s = Math.min(1, Math.abs(vn) / 450);
  if (s > result.hitStrength) result.hitStrength = s;
}

function closestOnSeg(px: number, py: number, seg: Segment2D): { x: number; y: number } {
  const { x1, y1, x2, y2 } = seg;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { x: x1, y: y1 };
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy };
}

/** Угол щит + горизонтальный обод: мяч залипает с низкой скоростью — выталкиваем к проёму. */
function unstickBackboardRimCrease(
  ball: BallPhysics,
  geom: HoopGeometry,
  side: HoopSide,
  r: number,
  dt: number,
): void {
  const { rimCenterX: rx, rimY, boardPlaneX: bx } = geom;
  const gapHalf = RIM_OPEN_HALF + 3;
  const yLo = rimY - r * 1.2;
  const yHi = rimY + r * 1.3;
  if (ball.y < yLo || ball.y > yHi) return;
  if (Math.hypot(ball.vx, ball.vy) > 130) return;

  const push = 420 * Math.min(1.2, dt * 60);

  if (side === HoopSide.Left) {
    const openLeft = rx - gapHalf;
    if (ball.x >= openLeft - 4) return;
    if (ball.x <= bx - r * 1.25) return;
    ball.vx += push;
    ball.vy += push * 0.22;
  } else {
    const openRight = rx + gapHalf;
    if (ball.x <= openRight + 4) return;
    if (ball.x >= bx + r * 1.25) return;
    ball.vx -= push;
    ball.vy += push * 0.22;
  }
}

function skipRimForThroughLane(
  ball: BallPhysics,
  geom: HoopGeometry,
  rBall: number,
): boolean {
  if (Math.abs(ball.x - geom.rimCenterX) > geom.throughLaneHalf) return false;
  if (ball.vy < -240 || ball.vy > 45) return false;
  if (ball.y < geom.rimY - rBall * 1.2) return false;
  if (ball.y > geom.rimY + rBall * 1.4) return false;
  return true;
}

function resolveCircleSegment(
  ball: BallPhysics,
  r: number,
  seg: Segment2D,
  restitution: number,
  friction: number,
  frameFrictionScale: number,
  result: HoopCollisionResult | undefined,
): void {
  const c = closestOnSeg(ball.x, ball.y, seg);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  if (dist < 1e-5) return;
  if (dist >= r) return;
  const inv = 1 / dist;
  nx *= inv;
  ny *= inv;
  let pen = r - dist - PENETRATION_SLOP;
  if (pen <= 0) return;
  pen *= POS_CORRECT_PERCENT;
  ball.x += nx * pen;
  ball.y += ny * pen;

  const ox = ball.vx;
  const oy = ball.vy;
  let vn = ball.vx * nx + ball.vy * ny;
  if (vn >= -8) {
    ball.vx += nx * STICK_PUSH * 0.02;
    ball.vy += ny * STICK_PUSH * 0.02;
    enforceOutbound(ball, nx, ny, MIN_OUTBOUND_NORMAL * 0.55);
    return;
  }

  recordHit(result, false, true, vn);
  const tx = -ny;
  const ty = nx;
  let vt = ball.vx * tx + ball.vy * ty;
  let vnNew = -restitution * vn;
  vnNew = Math.max(vnNew, MIN_OUTBOUND_NORMAL);
  const fr = friction * Math.min(1, Math.abs(vn) / SPEED_REF) * frameFrictionScale;
  vt *= Math.max(0.35, 1 - fr);
  const clamped = clampDelta(ox, oy, vnNew * nx + vt * tx, vnNew * ny + vt * ty, MAX_DV_BOARD);
  ball.vx = clamped.x;
  ball.vy = clamped.y;
  enforceOutbound(ball, nx, ny, MIN_OUTBOUND_NORMAL);
}

function resolveRimSegment(
  ball: BallPhysics,
  rBall: number,
  seg: Segment2D,
  rimY: number,
  cx: number,
  assistCenterY: number,
  frameFrictionScale: number,
  result: HoopCollisionResult | undefined,
): void {
  const c = closestOnSeg(ball.x, ball.y, seg);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  if (dist < 1e-5) return;
  if (dist >= rBall) return;
  let pen = rBall - dist - PENETRATION_SLOP;
  if (pen <= 0) return;
  const inv = 1 / dist;
  nx *= inv;
  ny *= inv;
  pen *= POS_CORRECT_PERCENT;
  ball.x += nx * pen;
  ball.y += ny * pen;

  const preVy = ball.vy;
  let vn = ball.vx * nx + ball.vy * ny;
  if (vn >= -6) {
    ball.vx += nx * STICK_PUSH * 0.025;
    ball.vy += ny * STICK_PUSH * 0.025;
    enforceOutbound(ball, nx, ny, MIN_OUTBOUND_NORMAL * 0.5);
    return;
  }

  recordHit(result, true, false, vn);

  const ox = ball.vx;
  const oy = ball.vy;
  const tx = -ny;
  const ty = nx;
  let vt = ball.vx * tx + ball.vy * ty;

  const sdx = seg.x2 - seg.x1;
  const sdy = seg.y2 - seg.y1;
  const segLen = Math.hypot(sdx, sdy);
  let tAlong = 0.5;
  if (segLen > 1e-5) {
    tAlong = ((c.x - seg.x1) * sdx + (c.y - seg.y1) * sdy) / (segLen * segLen);
    tAlong = Math.max(0, Math.min(1, tAlong));
  }
  const endDist = Math.min(tAlong, 1 - tAlong) * segLen;
  const sideCorner = segLen > 8 && endDist < rBall * 1.15;

  const aboveAssist = ball.y > assistCenterY;
  const fromAbove = ball.y > rimY - 6;
  const topHit = fromAbove && ny >= 0.32 && !sideCorner;
  const sideHit = sideCorner || (fromAbove && Math.abs(nx) >= Math.abs(ny) * 0.68 && !topHit);

  if (topHit) {
    let e = 0.52;
    if (aboveAssist) e *= 0.88;
    let vnNew = -e * vn;
    vnNew = Math.max(vnNew, MIN_OUTBOUND_NORMAL);
    const fr =
      FRICTION *
      RIM_FRICTION_PER_PASS *
      Math.min(1, Math.abs(vn) / SPEED_REF) *
      frameFrictionScale;
    vt *= Math.max(0.38, 1 - fr * 0.82);
    ball.vx = vnNew * nx + vt * tx;
    ball.vy = vnNew * ny + vt * ty;
    if (preVy < 0) {
      const g = Math.min(1, Math.abs(preVy) / 680);
      ball.vy += 42 * g;
      ball.vx += (ball.x >= cx ? 1 : -1) * 68 * g;
    }
  } else if (sideHit) {
    let e = 0.46;
    if (aboveAssist) e *= 0.87;
    let vnNew = -e * vn;
    vnNew = Math.max(vnNew, MIN_OUTBOUND_NORMAL);
    const fr =
      FRICTION *
      RIM_FRICTION_PER_PASS *
      Math.min(1, Math.abs(vn) / SPEED_REF) *
      frameFrictionScale;
    vt *= Math.max(0.38, 1 - fr * 0.62);
    const lateralBoost = Math.sign(nx || ball.x - cx || 1) * Math.min(110, Math.abs(vn) * 0.2);
    vt += lateralBoost;
    ball.vx = vnNew * nx + vt * tx;
    ball.vy = vnNew * ny + vt * ty;
  } else {
    let e = 0.4;
    if (aboveAssist) e *= 0.9;
    let vnNew = -e * vn;
    vnNew = Math.max(vnNew, MIN_OUTBOUND_NORMAL * 0.92);
    const fr =
      FRICTION *
      RIM_FRICTION_PER_PASS *
      Math.min(1, Math.abs(vn) / SPEED_REF) *
      frameFrictionScale;
    vt *= Math.max(0.38, 1 - fr);
    vt += (cx - ball.x) * 2.2;
    ball.vx = vnNew * nx + vt * tx;
    ball.vy = vnNew * ny + vt * ty;
  }

  if (aboveAssist) {
    ball.vx *= 0.95;
    ball.vy *= 0.98;
  }

  const c2 = clampDelta(ox, oy, ball.vx, ball.vy, MAX_DV_RIM);
  ball.vx = c2.x;
  ball.vy = c2.y;
  enforceOutbound(ball, nx, ny, MIN_OUTBOUND_NORMAL * 0.85);
}

function applyRimSubsteps(
  ball: BallPhysics,
  geom: HoopGeometry,
  rBall: number,
  frameFrictionScale: number,
  result: HoopCollisionResult | undefined,
): void {
  for (let s = 0; s < RIM_SUBSTEPS; s++) {
    for (let p = 0; p < RIM_PASSES_PER_SUB; p++) {
      if (skipRimForThroughLane(ball, geom, rBall)) continue;
      for (const seg of geom.rimSegments) {
        resolveRimSegment(
          ball,
          rBall,
          seg,
          geom.rimY,
          geom.rimCenterX,
          geom.assistCenterY,
          frameFrictionScale,
          result,
        );
      }
    }
  }
}

/**
 * Обод по высоте ~оранжевое кольцо на спрайте (верхняя половина хитбокса), щит — ближе к плоскости щита.
 */
export function buildHoopGeometry(hoop: HoopHitBox, side: HoopSide, ballRadius: number): HoopGeometry {
  const { anchorX, rimCenterX: rx, centerY: cy, halfWidth: hw, halfHeight: hh } = hoop;
  const gapHalf = RIM_OPEN_HALF + 3;
  const rimY = cy + hh * 0.5;
  const arm = Math.max(hw * 0.82, gapHalf + 18);

  let rimSegments: Segment2D[];
  if (side === HoopSide.Right) {
    rimSegments = [
      { x1: rx - arm, y1: rimY, x2: rx - gapHalf, y2: rimY },
      { x1: rx + gapHalf, y1: rimY, x2: rx + arm, y2: rimY },
    ];
  } else {
    rimSegments = [
      { x1: rx + arm, y1: rimY, x2: rx + gapHalf, y2: rimY },
      { x1: rx - gapHalf, y1: rimY, x2: rx - arm, y2: rimY },
    ];
  }

  /** Backboard segment stays at sprite anchor, not at rim opening offset. */
  const boardInset = 0.46;
  const bx = side === HoopSide.Right ? anchorX + hw * boardInset : anchorX - hw * boardInset;

  const backboard: Segment2D = {
    x1: bx,
    y1: cy - hh * 0.38,
    x2: bx,
    y2: cy + hh * 0.72,
  };

  const throughHalf = Math.max(10, gapHalf - ballRadius - 4);

  return {
    rimSegments,
    backboard,
    boardPlaneX: bx,
    assistCenterY: cy,
    rimCenterX: rx,
    rimY,
    throughLaneHalf: throughHalf,
  };
}

export function applyHoopCollisions(
  ball: BallPhysics,
  geom: HoopGeometry,
  side: HoopSide,
  radius: number,
  dt: number,
  result?: HoopCollisionResult,
): void {
  if (result) {
    result.rimHit = false;
    result.boardHit = false;
    result.hitStrength = 0;
  }
  const frameFrictionScale = Math.min(1.55, Math.max(0.45, dt * 60));
  applyRimSubsteps(ball, geom, radius, frameFrictionScale, result);
  for (let p = 0; p < BOARD_PASSES; p++) {
    resolveCircleSegment(
      ball,
      radius,
      geom.backboard,
      BOARD_RESTITUTION,
      FRICTION * 0.78,
      frameFrictionScale,
      result,
    );
  }
  unstickBackboardRimCrease(ball, geom, side, radius, dt);
}

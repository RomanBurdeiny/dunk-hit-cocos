import { Color, Graphics, Layers, Node, tween, Tween, UITransform, UIOpacity, Vec3 } from 'cc';

/**
 * «Дым» за мячом без ParticleSystem2D: в UI_2D слое частицы движка часто не видны.
 * Короткие круги с размытием масштаба и прозрачности — тот же приём, что у spawnFloorDustPuff.
 */
export interface BallSmokeTrailState {
  spawnAcc: number;
}

export function createBallSmokeTrailState(): BallSmokeTrailState {
  return { spawnAcc: 0 };
}

export function resetBallSmokeTrailState(state: BallSmokeTrailState): void {
  state.spawnAcc = 0;
}

const SMOKE_INTERVAL = 0.034;
const MIN_SPEED_SQ = 35 * 35;

function spawnSmokePuff(parent: Node, x: number, y: number): void {
  const n = new Node('smoke');
  n.layer = Layers.Enum.UI_2D;
  const tr = n.addComponent(UITransform);
  tr.setContentSize(24, 24);
  tr.anchorX = 0.5;
  tr.anchorY = 0.5;
  const gr = n.addComponent(Graphics);
  const baseR = 3.2 + Math.random() * 2.4;
  gr.fillColor = new Color(198, 200, 212, 150);
  gr.circle(0, 0, baseR);
  gr.fill();
  const op = n.addComponent(UIOpacity);
  op.opacity = 195;
  n.setParent(parent);
  n.setPosition(x, y, 0);
  const dur = 0.48 + Math.random() * 0.18;
  const scaleEnd = 2.4 + Math.random() * 0.85;
  Tween.stopAllByTarget(n);
  Tween.stopAllByTarget(op);
  tween(n)
    .to(dur, { scale: new Vec3(scaleEnd, scaleEnd, 1) }, { easing: 'quadOut' })
    .start();
  tween(op)
    .to(dur, { opacity: 0 })
    .call(() => n.destroy())
    .start();
}

/**
 * Вызывать каждый кадр в Playing при включённом дыме; позиция — за мячом по скорости.
 */
export function tickBallSmokeTrail(
  state: BallSmokeTrailState,
  parent: Node,
  x: number,
  y: number,
  vx: number,
  vy: number,
  dt: number,
  active: boolean,
): void {
  if (!active) {
    state.spawnAcc = 0;
    return;
  }
  const v2 = vx * vx + vy * vy;
  if (v2 < MIN_SPEED_SQ) {
    state.spawnAcc = 0;
    return;
  }
  const v = Math.sqrt(v2);
  const ox = (-vx / v) * 42;
  const oy = (-vy / v) * 42;
  state.spawnAcc += dt;
  while (state.spawnAcc >= SMOKE_INTERVAL) {
    state.spawnAcc -= SMOKE_INTERVAL;
    spawnSmokePuff(
      parent,
      x + ox + (Math.random() - 0.5) * 12,
      y + oy + (Math.random() - 0.5) * 12,
    );
  }
}

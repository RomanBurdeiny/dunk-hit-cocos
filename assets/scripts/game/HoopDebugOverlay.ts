import { Color, Graphics, Node, UITransform } from 'cc';
import { RIM_OPEN_HALF } from '../core/hoopDimensions';
import { GamePhase } from '../core/GamePhase';
import type { HoopSide } from '../core/HoopSide';
import type { GameLayout } from './GameLayout';

/** Отладочная отрисовка проёма и центра коллайдера в координатах игрового корня. */
export class HoopDebugOverlay {
  private gfx: Graphics | null = null;

  sync(
    parent: Node,
    layer: number,
    layout: GameLayout,
    side: HoopSide,
    normalizedY: number,
    phase: GamePhase,
    enabled: boolean,
  ): void {
    if (!enabled || phase !== GamePhase.Playing) {
      if (this.gfx?.node) this.gfx.node.active = false;
      return;
    }

    if (!this.gfx) {
      const n = new Node('HoopColliderDebug');
      n.layer = layer;
      n.setParent(parent);
      const tr = n.addComponent(UITransform);
      tr.setContentSize(4, 4);
      tr.anchorX = 0.5;
      tr.anchorY = 0.5;
      this.gfx = n.addComponent(Graphics);
      n.setSiblingIndex(parent.children.length - 1);
    }

    const g = this.gfx;
    const node = g.node;
    node.active = true;
    node.setPosition(0, 0, 0);
    g.clear();

    const hoop = layout.hoopHitBox(side, normalizedY);
    const { rimCenterX: rx, centerY: cy, halfHeight: hh } = hoop;
    const gapHalf = RIM_OPEN_HALF + 3;
    const rimY = cy + hh * 0.5;

    g.lineWidth = 3;
    g.strokeColor = new Color(0, 255, 180, 220);
    g.moveTo(rx - gapHalf, rimY);
    g.lineTo(rx + gapHalf, rimY);
    g.stroke();

    g.lineWidth = 2;
    g.strokeColor = new Color(255, 60, 200, 200);
    g.moveTo(rx, rimY - 14);
    g.lineTo(rx, rimY + 14);
    g.stroke();
  }
}

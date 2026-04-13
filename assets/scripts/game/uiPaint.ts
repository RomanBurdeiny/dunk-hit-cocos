import { Color, Graphics, Layers, Node, UITransform } from 'cc';

export function uiLayer(node: Node): void {
  node.layer = Layers.Enum.UI_2D;
}

/** Перерисовать залитый прямоугольник по размеру и якорю UITransform. */
export function paintSolidRect(g: Graphics, ui: UITransform, color: Color): void {
  g.clear();
  g.fillColor = color.clone();
  const w = ui.width;
  const h = ui.height;
  const x0 = -w * ui.anchorX;
  const y0 = -h * ui.anchorY;
  g.rect(x0, y0, w, h);
  g.fill();
}

/**
 * Залитый круг в локальном пространстве узла (центр по якорю UITransform).
 */
export function paintSolidCircle(g: Graphics, ui: UITransform, color: Color): void {
  g.clear();
  g.fillColor = color.clone();
  const w = ui.width;
  const h = ui.height;
  const r = Math.min(w, h) * 0.5;
  const cx = w * (0.5 - ui.anchorX);
  const cy = h * (0.5 - ui.anchorY);
  g.circle(cx, cy, r);
  g.fill();
}

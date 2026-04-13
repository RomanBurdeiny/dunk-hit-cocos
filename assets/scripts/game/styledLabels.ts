import { Color, Label, Node, UITransform, view } from 'cc';
import { uiLayer } from './uiPaint';

export const LABEL_WIDTH_MIN = 220;
export const LABEL_WIDTH_FRAC = 0.88;

export type StyledLabelOpts = {
  multiline?: boolean;
  minH?: number;
  italic?: boolean;
  bold?: boolean;
  shadow?: boolean;
  color?: Color;
  maxLabelWidth?: number;
};

/**
 * Крупный текст с тенью (как пункты меню): тень + передний план в одном holder.
 * Пульсация твинит весь holder.
 */
export function makeStyledMenuLabel(
  parent: Node,
  name: string,
  text: string,
  size: number,
  y: number,
  opts?: StyledLabelOpts,
): Label {
  const minH = opts?.minH ?? Math.max(56, size * 2.4);
  const vw = view.getVisibleSize().width;
  const maxW = Math.max(LABEL_WIDTH_MIN, vw * LABEL_WIDTH_FRAC);
  const labelW = opts?.maxLabelWidth != null ? opts.maxLabelWidth : maxW;
  const useItalic = opts?.italic !== false;
  const multiline = !!opts?.multiline;

  const holder = new Node(name);
  uiLayer(holder);
  holder.setParent(parent);
  holder.setPosition(0, y, 0);

  if (opts?.shadow !== false) {
    const shN = new Node('shadow');
    uiLayer(shN);
    shN.setParent(holder);
    shN.setPosition(5, -7, 0);
    const trS = shN.addComponent(UITransform);
    trS.setContentSize(labelW, minH);
    const labS = shN.addComponent(Label);
    labS.string = text;
    labS.fontSize = size;
    labS.lineHeight = size + (multiline ? 8 : 4);
    labS.horizontalAlign = Label.HorizontalAlign.CENTER;
    labS.verticalAlign = Label.VerticalAlign.CENTER;
    labS.color = new Color(8, 10, 22, 125);
    labS.isBold = opts?.bold === true;
    labS.enableWrapText = multiline;
    labS.overflow = multiline ? 3 : 2;
    if (useItalic) {
      (labS as Label & { isItalic?: boolean }).isItalic = true;
    }
  }

  const frN = new Node('text');
  uiLayer(frN);
  frN.setParent(holder);
  frN.setPosition(0, 0, 0);
  const tr = frN.addComponent(UITransform);
  tr.setContentSize(labelW, minH);
  const lab = frN.addComponent(Label);
  lab.string = text;
  lab.fontSize = size;
  lab.lineHeight = size + (multiline ? 8 : 4);
  lab.horizontalAlign = Label.HorizontalAlign.CENTER;
  lab.verticalAlign = Label.VerticalAlign.CENTER;
  lab.color = (opts?.color ?? Color.WHITE).clone();
  lab.isBold = opts?.bold === true;
  lab.enableWrapText = multiline;
  lab.overflow = multiline ? 3 : 2;
  if (useItalic) {
    (lab as Label & { isItalic?: boolean }).isItalic = true;
  }
  return lab;
}

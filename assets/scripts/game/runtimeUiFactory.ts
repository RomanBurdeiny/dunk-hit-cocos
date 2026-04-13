import {
  BlockInputEvents,
  Button,
  Camera,
  Canvas,
  Color,
  Graphics,
  ImageAsset,
  Label,
  Layers,
  Node,
  Rect,
  resources,
  Size,
  Sprite,
  SpriteFrame,
  Texture2D,
  tween,
  Tween,
  UITransform,
  UIOpacity,
  Vec2,
  Vec3,
  Widget,
  view,
} from 'cc';
import type { DunkGameController } from './DunkGameController';
import {
  BALL_DIAMETER,
  HOOP_RIM_OFFSET_FROM_ANCHOR_X,
  HOOP_VISUAL_H,
  HOOP_VISUAL_W,
  RIM_OPEN_HALF,
} from '../core/hoopDimensions';
import { makeStyledMenuLabel } from './styledLabels';
import {
  UI_BALL_SKIN,
  UI_GAME_OVER_DIM,
  UI_PRIMARY_BUTTON,
  UI_SCENE_BG,
  UI_TIMER_BAR_BG,
  UI_TIMER_BAR_FILL,
} from './uiTheme';
import { paintSolidCircle, paintSolidRect, uiLayer } from './uiPaint';

export { BALL_DIAMETER } from '../core/hoopDimensions';
export { paintSolidRect, paintSolidCircle } from './uiPaint';
const DIM_MARGIN_W = 2.2;
const DIM_MARGIN_H = 2.2;
const TIMER_BAR_MAX = 540;
const TIMER_BAR_FRAC = 0.82;
const TIMER_BAR_INSET = 16;

/**
 * Мяч: тень + тонкий обод; сверху узор **буквы Ж** (два «рога» снизу вверх к центру + перекладина),
 * как на кириллической букве; лёгкие дуги швов для объёма.
 */
export function paintBasketball(g: Graphics, ui: UITransform, skin: Color = UI_BALL_SKIN): void {
  const w = ui.width;
  const h = ui.height;
  const cx = w * (0.5 - ui.anchorX);
  const cy = h * (0.5 - ui.anchorY);
  const r = Math.min(w, h) * 0.5 - 1.5;
  const seam = new Color(34, 32, 38, 255);
  const seamSoft = new Color(52, 48, 56, 200);

  g.clear();
  g.fillColor = skin.clone();
  g.circle(cx, cy, r);
  g.fill();

  g.fillColor = new Color(165, 72, 22, 108);
  g.circle(cx - r * 0.22, cy - r * 0.36, r * 0.58);
  g.fill();
  g.fillColor = new Color(210, 118, 48, 55);
  g.circle(cx - r * 0.12, cy - r * 0.28, r * 0.72);
  g.fill();

  g.lineWidth = Math.max(1.25, r * 0.05);
  g.strokeColor = seamSoft.clone();
  g.circle(cx, cy, Math.max(1, r - 0.95));
  g.stroke();

  const lwZh = Math.max(2.15, r * 0.078);
  g.lineWidth = lwZh;
  g.strokeColor = seam.clone();

  /** Ж: левый луч (низ-слева → к верхней средней точке). */
  g.moveTo(cx - r * 0.76, cy + r * 0.42);
  g.quadraticCurveTo(cx - r * 0.32, cy + r * 0.02, cx - r * 0.06, cy - r * 0.72);
  g.stroke();

  /** Ж: правый луч (низ-справа → к той же вершине). */
  g.moveTo(cx + r * 0.76, cy + r * 0.42);
  g.quadraticCurveTo(cx + r * 0.32, cy + r * 0.02, cx + r * 0.06, cy - r * 0.72);
  g.stroke();

  /** Перекладина «Ж» (слегка наклонена, как в шрифте). */
  g.moveTo(cx - r * 0.46, cy - r * 0.08);
  g.quadraticCurveTo(cx, cy - r * 0.22, cx + r * 0.46, cy - r * 0.08);
  g.stroke();

  g.lineWidth = Math.max(1.45, r * 0.055);
  g.strokeColor = seamSoft.clone();

  /** Лёгкий «экватор» для читаемости баскетбольного шара. */
  g.moveTo(cx - r * 0.88, cy - r * 0.06);
  g.quadraticCurveTo(cx, cy + r * 0.18, cx + r * 0.88, cy - r * 0.06);
  g.stroke();
}

function spriteFrameFromTexture(tex: Texture2D): SpriteFrame {
  const withImg = tex as Texture2D & { image?: ImageAsset };
  if (withImg.image) {
    return SpriteFrame.createWithImage(withImg.image);
  }
  const sf = new SpriteFrame();
  const w = Math.max(1, tex.width || 1);
  const h = Math.max(1, tex.height || 1);
  sf.texture = tex;
  sf.rect = new Rect(0, 0, w, h);
  sf.offset = new Vec2(0, 0);
  sf.originalSize = new Size(w, h);
  sf.packable = false;
  return sf;
}

/** Размер кадра в пикселях (без принудительного квадрата — иначе мяч «сплющивается»). */
function spriteFramePixelSize(frame: SpriteFrame): { w: number; h: number } {
  const os = frame.originalSize;
  if (os && os.width > 0 && os.height > 0) {
    return { w: os.width, h: os.height };
  }
  const r = frame.rect;
  return { w: Math.max(1, r.width), h: Math.max(1, r.height) };
}

/**
 * Спрайт на дочернем узле, пропорции сохраняются, вписывание в прямоугольник boxW×boxH.
 */
function attachSpriteChildFittingBox(
  parent: Node,
  gfx: Graphics,
  boxW: number,
  boxH: number,
  frame: SpriteFrame,
  childName: string,
): void {
  const { w: fw, h: fh } = spriteFramePixelSize(frame);
  const scale = Math.min(boxW / fw, boxH / fh);
  const dispW = fw * scale;
  const dispH = fh * scale;

  const spr = new Node(childName);
  uiLayer(spr);
  spr.setParent(parent);
  spr.setPosition(0, 0, 0);
  const sui = spr.addComponent(UITransform);
  sui.setContentSize(dispW, dispH);
  sui.anchorX = 0.5;
  sui.anchorY = 0.5;
  const sp = spr.addComponent(Sprite);
  sp.sizeMode = Sprite.SizeMode.CUSTOM;
  sp.color = Color.WHITE.clone();
  sp.spriteFrame = frame;
  gfx.destroy();
  spr.setSiblingIndex(parent.children.length - 1);
}

function attachBallSpriteChild(parent: Node, gfx: Graphics, diameter: number, frame: SpriteFrame): void {
  attachSpriteChildFittingBox(parent, gfx, diameter, diameter, frame, 'BallTex');
}

function loadBallTextureIntoNode(node: Node, gfx: Graphics, diameter: number): void {
  const tryAttach = (frame: SpriteFrame | null): boolean => {
    if (!frame) return false;
    try {
      attachBallSpriteChild(node, gfx, diameter, frame);
      return true;
    } catch (e) {
      console.warn('[DunkHit] не удалось показать спрайт мяча', e);
      return false;
    }
  };

  resources.load('ball', ImageAsset, (errImg, img) => {
    if (!errImg && img) {
      try {
        if (tryAttach(SpriteFrame.createWithImage(img))) return;
      } catch {
        /* дальше Texture2D / SpriteFrame */
      }
    }
    resources.load('ball', Texture2D, (errTex, tex) => {
      if (!errTex && tex) {
        try {
          if (tryAttach(spriteFrameFromTexture(tex))) return;
        } catch {
          /* дальше SpriteFrame */
        }
      }
      resources.load('ball', SpriteFrame, (errSf, sf) => {
        if (!tryAttach(sf)) {
          console.warn('[DunkHit] resources/ball.png не загрузился — векторный мяч.', errSf ?? errTex ?? errImg);
        }
      });
    });
  });
}

function loadHoopTextureIntoNode(node: Node, gfx: Graphics, boxW: number, boxH: number): void {
  const tryAttach = (frame: SpriteFrame | null): boolean => {
    if (!frame) return false;
    try {
      attachSpriteChildFittingBox(node, gfx, boxW, boxH, frame, 'HoopTex');
      return true;
    } catch (e) {
      console.warn('[DunkHit] не удалось показать спрайт кольца', e);
      return false;
    }
  };

  resources.load('hoop', ImageAsset, (errImg, img) => {
    if (!errImg && img) {
      try {
        if (tryAttach(SpriteFrame.createWithImage(img))) return;
      } catch {
        /* Texture2D / SpriteFrame */
      }
    }
    resources.load('hoop', Texture2D, (errTex, tex) => {
      if (!errTex && tex) {
        try {
          if (tryAttach(spriteFrameFromTexture(tex))) return;
        } catch {
          /* SpriteFrame */
        }
      }
      resources.load('hoop', SpriteFrame, (errSf, sf) => {
        if (!tryAttach(sf)) {
          console.warn('[DunkHit] resources/hoop.png не загрузился — векторное кольцо.', errSf ?? errTex ?? errImg);
        }
      });
    });
  });
}

function basketBallNode(diameter: number): Node {
  const node = new Node('Ball');
  uiLayer(node);
  const ui = node.addComponent(UITransform);
  ui.setContentSize(diameter, diameter);
  ui.anchorX = 0.5;
  ui.anchorY = 0.5;
  const gfx = node.addComponent(Graphics);
  paintBasketball(gfx, ui);
  loadBallTextureIntoNode(node, gfx, diameter);
  return node;
}

/**
 * Короткая «пыль» у контакта с полом: мелкие точки разлетаются и гаснут ~0,8–1 с.
 * Родитель — тот же, что у мяча (__AUTO_UI__), координаты в той же системе, что и game X/Y.
 */
/**
 * Всплеск при тапе: частицы от центра мяча, разлёт во все стороны (как «отскок от воздуха»).
 */
export function spawnBallTapBurst(parent: Node, x: number, y: number): void {
  const count = 18;
  for (let i = 0; i < count; i++) {
    const n = new Node('tapSpark');
    uiLayer(n);
    const tr = n.addComponent(UITransform);
    tr.setContentSize(8, 8);
    tr.anchorX = 0.5;
    tr.anchorY = 0.5;
    const gr = n.addComponent(Graphics);
    const s = 0.9 + Math.random() * 1.5;
    const warm = Math.random() < 0.45;
    const dust = warm
      ? new Color(255, 200, 140, 230)
      : new Color(255, 248, 235, 220);
    gr.fillColor = dust;
    gr.circle(0, 0, s);
    gr.fill();
    const op = n.addComponent(UIOpacity);
    op.opacity = 240;
    n.setParent(parent);
    const ox = (Math.random() - 0.5) * BALL_DIAMETER * 0.35;
    const oy = (Math.random() - 0.5) * BALL_DIAMETER * 0.35;
    n.setPosition(x + ox, y + oy, 0);

    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
    const dist = 28 + Math.random() * 52;
    const tx = x + Math.cos(angle) * dist;
    const ty = y + Math.sin(angle) * dist;
    const dur = 0.42 + Math.random() * 0.22;

    Tween.stopAllByTarget(n);
    Tween.stopAllByTarget(op);
    tween(n).to(dur, { position: new Vec3(tx, ty, 0) }, { easing: 'quadOut' }).start();
    tween(op)
      .to(dur + 0.05, { opacity: 0 })
      .call(() => n.destroy())
      .start();
  }
}

export function spawnFloorDustPuff(parent: Node, x: number, y: number): void {
  const count = 22;
  for (let i = 0; i < count; i++) {
    const n = new Node('dust');
    uiLayer(n);
    const tr = n.addComponent(UITransform);
    tr.setContentSize(10, 10);
    tr.anchorX = 0.5;
    tr.anchorY = 0.5;
    const gr = n.addComponent(Graphics);
    const s = 1.1 + Math.random() * 1.4;
    const dust = new Color(248, 238, 222, 235);
    gr.fillColor = dust;
    gr.circle(0, 0, s);
    gr.fill();
    const op = n.addComponent(UIOpacity);
    op.opacity = 245;
    n.setParent(parent);
    n.setPosition(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 6, 0);

    /** Разлёт в основном вверх от точки контакта (не «ползёт» вдоль пола). */
    const angle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.35;
    const dist = 16 + Math.random() * 44;
    const tx = x + Math.cos(angle) * dist;
    const ty = y + Math.sin(angle) * dist;
    const dur = 0.75 + Math.random() * 0.25;

    Tween.stopAllByTarget(n);
    Tween.stopAllByTarget(op);
    tween(n).to(dur, { position: new Vec3(tx, ty, 0) }, { easing: 'quadOut' }).start();
    tween(op)
      .to(dur + 0.06, { opacity: 0 })
      .call(() => n.destroy())
      .start();
  }
}

/**
 * Узел «корзина»: `resources/hoop.png` при успешной загрузке, иначе вектор из paintHoopGraphic.
 * Якорь (0.5,0.5), габариты как у hit box в GameLayout.
 */
function hoopVisualNode(w: number, h: number): Node {
  const node = new Node('Hoop');
  uiLayer(node);
  const ui = node.addComponent(UITransform);
  ui.setContentSize(w, h);
  ui.anchorX = 0.5;
  ui.anchorY = 0.5;
  const gfx = node.addComponent(Graphics);
  paintHoopGraphic(gfx, w, h);
  loadHoopTextureIntoNode(node, gfx, w, h);
  return node;
}

function paintHoopGraphic(g: Graphics, w: number, h: number): void {
  const cBoardOuter = new Color(195, 210, 228, 255);
  const cBoardFace = new Color(248, 252, 255, 255);
  const cBoardLine = new Color(120, 145, 170, 255);
  const cTarget = new Color(220, 75, 55, 255);
  const cRim = new Color(255, 125, 42, 255);
  const cRimHi = new Color(255, 200, 140, 200);
  const cRimShadow = new Color(160, 55, 15, 255);
  const cBracket = new Color(90, 95, 108, 255);
  const cNet = new Color(220, 222, 232, 210);

  g.clear();

  /** Профиль: щит ребром справа, консоль к ободу (отрезок), сетка-трапеция. */
  const rcy = h * 0.05;
  const boardW = w * 0.1;
  const boardH = h * 0.52;
  const boardBottom = rcy - h * 0.02;
  const boardX = w * 0.28 - boardW;
  /** Проём как в физике; сдвиг к «внутренней» стороне (к центру поля), зеркалится scale.x на узле. */
  const rimOx = -HOOP_RIM_OFFSET_FROM_ANCHOR_X;
  const rimHalfW = RIM_OPEN_HALF;
  const rimThick = Math.max(5, h * 0.045);
  const rimLeft = -rimHalfW + rimOx;
  const rimRight = rimHalfW + rimOx;
  const bracketY = boardBottom + boardH * 0.28;
  const bracketX0 = boardX - boardW * 0.5;
  const bracketX1 = rimLeft + rimHalfW * 0.15;

  g.fillColor = cBoardOuter.clone();
  g.rect(boardX - boardW * 0.5, boardBottom, boardW, boardH);
  g.fill();
  g.lineWidth = 1.8;
  g.strokeColor = cBoardLine.clone();
  g.rect(boardX - boardW * 0.5, boardBottom, boardW, boardH);
  g.stroke();

  const faceInset = Math.max(1.2, boardW * 0.18);
  g.fillColor = cBoardFace.clone();
  g.rect(boardX - boardW * 0.5 + faceInset, boardBottom + faceInset, boardW - faceInset * 2, boardH - faceInset * 2);
  g.fill();

  const sq = Math.min(18, boardH * 0.22);
  const targetCy = boardBottom + boardH * 0.58;
  g.fillColor = cTarget.clone();
  g.rect(boardX - sq * 0.5, targetCy - sq * 0.5, sq, sq);
  g.fill();
  g.lineWidth = 1.35;
  g.strokeColor = cBoardLine.clone();
  g.rect(boardX - sq * 0.5, targetCy - sq * 0.5, sq, sq);
  g.stroke();

  g.lineWidth = 5;
  g.strokeColor = cBracket.clone();
  g.moveTo(bracketX0, bracketY);
  g.lineTo(bracketX1, rcy - rimThick * 0.35);
  g.stroke();

  g.fillColor = cRimShadow.clone();
  g.rect(rimLeft - 1.5, rcy - rimThick * 0.5 - 1, rimRight - rimLeft + 3, rimThick + 2);
  g.fill();

  g.fillColor = cRim.clone();
  g.rect(rimLeft, rcy - rimThick * 0.5, rimRight - rimLeft, rimThick);
  g.fill();
  g.lineWidth = 2;
  g.strokeColor = cRimHi.clone();
  g.moveTo(rimLeft + rimHalfW * 0.2, rcy + rimThick * 0.38);
  g.lineTo(rimRight - rimHalfW * 0.2, rcy + rimThick * 0.38);
  g.stroke();

  g.lineWidth = 2.2;
  g.strokeColor = cRimShadow.clone();
  g.moveTo(rimLeft, rcy - rimThick * 0.58);
  g.lineTo(rimRight, rcy - rimThick * 0.58);
  g.stroke();

  const yRim = rcy - rimThick * 0.5;
  const yNet = yRim - h * 0.22;
  const netTopW = rimRight - rimLeft;
  const netBotW = netTopW * 0.62;
  g.lineWidth = 1.15;
  g.strokeColor = cNet.clone();
  const cols = 8;
  for (let c = 0; c <= cols; c++) {
    const t = c / cols;
    const xTop = rimLeft + t * netTopW;
    const xBot = rimOx - netBotW * 0.5 + t * netBotW;
    g.moveTo(xTop, yRim + 2);
    g.lineTo(xBot, yNet);
    g.stroke();
  }
  const rows = 4;
  for (let r = 1; r <= rows; r++) {
    const ty = yRim + 4 + (yNet - yRim - 4) * (r / (rows + 1));
    const tRow = r / (rows + 1);
    const halfW = netTopW * 0.48 * (1 - tRow) + netBotW * 0.48 * tRow;
    g.moveTo(rimOx - halfW, ty);
    g.lineTo(rimOx + halfW, ty);
    g.stroke();
  }
}

/** Цветной прямоугольник через Graphics — без ImageAsset/SpriteFrame (в 3.8 срывается PixelFormat на ImageAsset). */
function solidRectNode(
  name: string,
  w: number,
  h: number,
  color: Color,
  anchorX = 0.5,
  anchorY = 0.5,
): Node {
  const node = new Node(name);
  uiLayer(node);
  const ui = node.addComponent(UITransform);
  ui.setContentSize(w, h);
  ui.anchorX = anchorX;
  ui.anchorY = anchorY;
  const gfx = node.addComponent(Graphics);
  paintSolidRect(gfx, ui, color);
  return node;
}

function addFullScreenWidget(node: Node): void {
  const w = node.addComponent(Widget);
  w.isAlignTop = true;
  w.isAlignBottom = true;
  w.isAlignLeft = true;
  w.isAlignRight = true;
  w.top = w.bottom = w.left = w.right = 0;
  w.alignMode = Widget.AlignMode.ON_WINDOW_RESIZE;
}

/** Полноэкранный слой: центр экрана (0,0), размер = видимая область. */
function attachFullscreenCenterLayer(node: Node, width: number, height: number): UITransform {
  uiLayer(node);
  const tr = node.addComponent(UITransform);
  tr.setContentSize(width, height);
  tr.anchorX = 0.5;
  tr.anchorY = 0.5;
  node.setPosition(0, 0, 0);
  addFullScreenWidget(node);
  return tr;
}

function findCameraChild(canvas: Node): Node | null {
  for (const ch of canvas.children) {
    if (ch.getComponent(Camera)) return ch;
  }
  return null;
}

/** Canvas + ортокамера под UI (если в сцене ещё нет камеры). */
export function ensureCanvasCamera(host: Node): void {
  uiLayer(host);
  const canvas = host.getComponent(Canvas) ?? host.addComponent(Canvas);

  let camNode = findCameraChild(host);
  if (!camNode) {
    camNode = new Node('Main Camera');
    uiLayer(camNode);
    camNode.setParent(host);
    camNode.setSiblingIndex(0);
    camNode.setPosition(0, 0, 1000);
    const cam = camNode.addComponent(Camera);
    cam.projection = Camera.ProjectionType.ORTHO;
    cam.near = 0;
    cam.far = 4000;
    cam.clearFlags = Camera.ClearFlag.SOLID_COLOR;
    cam.clearColor = UI_SCENE_BG;
    cam.visibility = Layers.Enum.UI_2D;
  }

  const camComp = camNode.getComponent(Camera);
  if (camComp) {
    const vs = view.getVisibleSize();
    camComp.orthoHeight = Math.max(vs.height / 2, 320);
    camComp.visibility = Layers.Enum.UI_2D;
    camComp.priority = 100;
    camComp.clearColor = UI_SCENE_BG;
    canvas.cameraComponent = camComp;
    canvas.alignCanvasWithScreen = true;
  }
}

/** Отключает все камеры в поддереве, кроме UI (шаблонная Main Camera перестаёт перекрывать интерфейс). */
export function disableAllCamerasExcept(root: Node, keep: Camera): void {
  const keepNode = keep.node;
  const walk = (n: Node): void => {
    const cam = n.getComponent(Camera);
    if (cam && n !== keepNode) cam.enabled = false;
    for (let i = 0; i < n.children.length; i++) walk(n.children[i]!);
  };
  walk(root);
}

/** Собирает всё дерево UI и игровые спрайты; заполняет поля DunkGameController. */
export function buildRuntimeGameUi(c: DunkGameController): void {
  const host = c.node;
  host.getChildByName('__AUTO_UI__')?.destroy();

  const root = new Node('__AUTO_UI__');
  uiLayer(root);
  root.setParent(host);
  root.setSiblingIndex(host.children.length - 1);

  const vs = view.getVisibleSize();
  attachFullscreenCenterLayer(root, vs.width, vs.height);

  const halfH = vs.height / 2;
  const barW = Math.min(TIMER_BAR_MAX, vs.width * TIMER_BAR_FRAC);

  /** Мяч и кольцо сначала — меню (прозрачный слой) сверху, чтобы текст был поверх мяча. */
  c.ballNode = basketBallNode(BALL_DIAMETER);
  c.ballNode.setParent(root);

  c.hoopNode = hoopVisualNode(HOOP_VISUAL_W, HOOP_VISUAL_H);
  c.hoopNode.setParent(root);
  if (!c.hoopNode.getComponent(UIOpacity)) c.hoopNode.addComponent(UIOpacity);

  c.menuRoot = new Node('MenuRoot');
  c.menuRoot.setParent(root);
  attachFullscreenCenterLayer(c.menuRoot, vs.width, vs.height);

  c.menuTitleLabel = makeStyledMenuLabel(c.menuRoot, 'Title', 'DUNK HIT', 58, halfH - 110, {
    bold: true,
    minH: 88,
    color: new Color(255, 252, 248, 255),
  });
  c.menuBestLabel = makeStyledMenuLabel(c.menuRoot, 'MenuBest', 'Best: 0', 26, halfH - 205, {
    bold: false,
    minH: 52,
    color: new Color(230, 236, 255, 255),
  });
  c.tutorialLabel = null;
  c.introTapLabel = makeStyledMenuLabel(c.menuRoot, 'Intro', 'TAP TO DUNK', 36, -halfH * 0.34, {
    bold: false,
    minH: 76,
    color: new Color(255, 245, 220, 255),
  });

  c.timerRoot = new Node('TimerRoot');
  uiLayer(c.timerRoot);
  c.timerRoot.setParent(root);
  c.timerRoot.setPosition(0, halfH - 48, 0);
  c.timerRoot.addComponent(UITransform).setContentSize(barW, 26);

  const barBg = solidRectNode('TimerBg', barW, 24, UI_TIMER_BAR_BG);
  barBg.setParent(c.timerRoot);
  barBg.setPosition(0, 0, 0);

  c.timerFullWidth = barW - TIMER_BAR_INSET;
  const fill = solidRectNode('TimerFill', c.timerFullWidth, 20, UI_TIMER_BAR_FILL, 1, 0.5);
  fill.setParent(c.timerRoot);
  const fillUi = fill.getComponent(UITransform)!;
  fill.setPosition(barW / 2, 0, 0);
  c.timerBarGraphics = fill.getComponent(Graphics)!;
  c.timerBarUi = fillUi;

  c.scoreLabel = makeStyledMenuLabel(root, 'Score', '0', 44, halfH - 110, {
    bold: true,
    italic: false,
    minH: 80,
    maxLabelWidth: 280,
    color: new Color(255, 252, 248, 255),
  });

  c.gameOverRoot = new Node('GameOverRoot');
  uiLayer(c.gameOverRoot);
  c.gameOverRoot.setParent(root);
  addFullScreenWidget(c.gameOverRoot);
  c.gameOverRoot.addComponent(BlockInputEvents);

  const dim = solidRectNode(
    'Dim',
    Math.max(2400, vs.width * DIM_MARGIN_W),
    Math.max(3200, vs.height * DIM_MARGIN_H),
    UI_GAME_OVER_DIM,
  );
  dim.setParent(c.gameOverRoot);
  dim.setPosition(0, 0, 0);

  c.timeoutLabel = makeStyledMenuLabel(c.gameOverRoot, 'Timeout', 'TIME OUT…', 40, 120, {
    bold: true,
    italic: false,
    minH: 88,
    color: new Color(255, 252, 248, 255),
  });
  c.overScoreLabel = makeStyledMenuLabel(c.gameOverRoot, 'OverScore', 'Score: 0', 32, 40, {
    bold: false,
    italic: false,
    minH: 56,
    color: new Color(230, 236, 255, 255),
  });
  c.overBestLabel = makeStyledMenuLabel(c.gameOverRoot, 'OverBest', 'Best: 0', 28, -30, {
    bold: false,
    italic: false,
    minH: 52,
    color: new Color(230, 236, 255, 255),
  });

  const btnN = new Node('TryAgain');
  uiLayer(btnN);
  btnN.setParent(c.gameOverRoot);
  btnN.setPosition(0, -200, 0);
  btnN.addComponent(UITransform).setContentSize(260, 72);
  const btnBg = solidRectNode('BtnBg', 260, 72, UI_PRIMARY_BUTTON);
  btnBg.setParent(btnN);
  const btn = btnN.addComponent(Button);
  btn.target = btnBg;
  btn.transition = Button.Transition.NONE;
  const tryLab = makeStyledMenuLabel(btnN, 'TryAgainTxt', 'TRY AGAIN', 30, 0, {
    bold: true,
    italic: false,
    minH: 56,
    maxLabelWidth: 258,
    color: new Color(255, 252, 248, 255),
  });
  c.tryAgainPulseTarget = tryLab.node.parent!;
  c.tryAgainButton = btn;

  c.gameOverRoot.active = false;
}

import {
  BlockInputEvents,
  Button,
  Camera,
  Canvas,
  Color,
  ImageAsset,
  Label,
  Layers,
  Node,
  Sprite,
  SpriteFrame,
  UITransform,
  UIOpacity,
  Vec3,
  Widget,
  view,
} from 'cc';
import type { DunkGameController } from './DunkGameController';

function uiLayer(node: Node): void {
  node.layer = Layers.Enum.UI_2D;
}

/** Одноточечная белая текстура + цвет на Sprite (как в ТЗ — цветные «квадраты»). */
function solidSpriteNode(name: string, w: number, h: number, color: Color): Node {
  const node = new Node(name);
  uiLayer(node);
  const ui = node.addComponent(UITransform);
  ui.setContentSize(w, h);
  const img = new ImageAsset();
  img.reset({
    width: 1,
    height: 1,
    format: ImageAsset.PixelFormat.RGBA8888,
  });
  img.uploadData(new Uint8Array([255, 255, 255, 255]));
  const sp = node.addComponent(Sprite);
  sp.sizeMode = Sprite.SizeMode.CUSTOM;
  const frame = SpriteFrame.createWithImage(img);
  frame.packable = false;
  sp.spriteFrame = frame;
  sp.color = color.clone();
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

function makeLabel(
  parent: Node,
  name: string,
  text: string,
  size: number,
  y: number,
  opts?: { multiline?: boolean; minH?: number },
): Label {
  const n = new Node(name);
  uiLayer(n);
  n.setParent(parent);
  n.setPosition(0, y, 0);
  const vw = view.getVisibleSize().width;
  const maxW = Math.max(220, vw * 0.88);
  const tr = n.addComponent(UITransform);
  const h = opts?.minH ?? Math.max(48, size * 2.2);
  tr.setContentSize(maxW, h);
  const lab = n.addComponent(Label);
  lab.string = text;
  lab.fontSize = size;
  lab.lineHeight = size + (opts?.multiline ? 8 : 4);
  lab.horizontalAlign = Label.HorizontalAlign.CENTER;
  lab.verticalAlign = Label.VerticalAlign.CENTER;
  lab.color = Color.WHITE.clone();
  lab.isBold = size >= 32;
  lab.enableWrapText = !!opts?.multiline;
  /** На узких экранах иначе текст уезжает за край (видно только «TAP TO»). */
  /** 3.8: RESIZE_HEIGHT; 2 = SHRINK — числа, чтобы не падать, если enum не прогружен. */
  lab.overflow = opts?.multiline ? 3 : 2;
  return lab;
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
  let canvas = host.getComponent(Canvas);
  if (!canvas) canvas = host.addComponent(Canvas);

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
    cam.clearColor = new Color(52, 62, 88, 255);
    cam.visibility = Layers.Enum.UI_2D;
  }

  const camComp = camNode!.getComponent(Camera);
  if (camComp) {
    const vs = view.getVisibleSize();
    camComp.orthoHeight = Math.max(vs.height / 2, 320);
    camComp.visibility = Layers.Enum.UI_2D;
    /** Рисуем UI после прочих камер шаблона (иначе Main Camera даёт «пустой» кадр поверх канваса). */
    camComp.priority = 100;
    canvas.cameraComponent = camComp;
    canvas.alignCanvasWithScreen = true;
  }
}

/** Отключает все камеры в поддереве, кроме UI (шаблонная Main Camera перестаёт перекрывать интерфейс). */
export function disableAllCamerasExcept(root: Node, keep: Camera): void {
  const keepNode = keep.node;
  const walk = (n: Node): void => {
    const cam = n.getComponent(Camera);
    if (cam && n !== keepNode) {
      cam.enabled = false;
    }
    for (let i = 0; i < n.children.length; i++) {
      walk(n.children[i]!);
    }
  };
  walk(root);
}

/** Собирает всё дерево UI и игровые спрайты; заполняет поля DunkGameController. */
export function buildRuntimeGameUi(c: DunkGameController): void {
  const host = c.node;
  const old = host.getChildByName('__AUTO_UI__');
  old?.destroy();

  const root = new Node('__AUTO_UI__');
  uiLayer(root);
  root.setParent(host);
  root.setSiblingIndex(host.children.length - 1);
  root.addComponent(UITransform);
  addFullScreenWidget(root);

  const halfH = view.getVisibleSize().height / 2;
  const vw = view.getVisibleSize().width;

  const C_ORANGE = new Color(240, 140, 40, 255);
  const C_HOOP = new Color(190, 110, 100, 255);
  const C_BAR_BG = new Color(30, 40, 58, 255);
  const C_BTN = new Color(55, 160, 95, 255);

  /** Сначала мяч/корзина (как фон), затем меню и HUD — подписи не перекрываются мячом. */
  c.ballNode = solidSpriteNode('Ball', 56, 56, C_ORANGE);
  c.ballNode.setParent(root);

  c.hoopNode = solidSpriteNode('Hoop', 104, 118, C_HOOP);
  c.hoopNode.setParent(root);
  if (!c.hoopNode.getComponent(UIOpacity)) c.hoopNode.addComponent(UIOpacity);

  c.menuRoot = new Node('MenuRoot');
  uiLayer(c.menuRoot);
  c.menuRoot.setParent(root);
  addFullScreenWidget(c.menuRoot);

  makeLabel(c.menuRoot, 'Title', 'DUNK HIT', 54, halfH - 140, { minH: 72 });
  c.menuBestLabel = makeLabel(c.menuRoot, 'MenuBest', 'Рекорд: 0', 28, halfH - 230);
  c.tutorialLabel = makeLabel(
    c.menuRoot,
    'Tutorial',
    'Тапайте в любое место,\nчтобы подбрасывать мяч к корзине.',
    26,
    halfH - 320,
    { multiline: true, minH: 120 },
  );
  c.introTapLabel = makeLabel(c.menuRoot, 'Intro', 'TAP TO DUNK!', 34, halfH - 480, { minH: 80 });

  const barW = Math.min(540, vw * 0.82);

  c.timerRoot = new Node('TimerRoot');
  uiLayer(c.timerRoot);
  c.timerRoot.setParent(root);
  c.timerRoot.setPosition(0, halfH - 48, 0);
  const timerTr = c.timerRoot.addComponent(UITransform);
  timerTr.setContentSize(barW, 26);

  const barBg = solidSpriteNode('TimerBg', barW, 24, C_BAR_BG);
  barBg.setParent(c.timerRoot);
  barBg.setPosition(0, 0, 0);

  c.timerFullWidth = barW - 16;
  const fill = solidSpriteNode('TimerFill', c.timerFullWidth, 20, new Color(80, 180, 255, 255));
  fill.setParent(c.timerRoot);
  const fillUi = fill.getComponent(UITransform)!;
  fillUi.anchorX = 1;
  fillUi.anchorY = 0.5;
  fill.setPosition(barW / 2, 0, 0);
  c.timerBarSprite = fill.getComponent(Sprite)!;
  c.timerBarUi = fillUi;

  const scoreN = new Node('Score');
  uiLayer(scoreN);
  scoreN.setParent(root);
  scoreN.setPosition(0, halfH - 110, 0);
  scoreN.addComponent(UITransform).setContentSize(200, 64);
  const sl = scoreN.addComponent(Label);
  sl.string = '0';
  sl.fontSize = 44;
  sl.isBold = true;
  sl.horizontalAlign = Label.HorizontalAlign.CENTER;
  sl.verticalAlign = Label.VerticalAlign.CENTER;
  c.scoreLabel = sl;

  c.gameOverRoot = new Node('GameOverRoot');
  uiLayer(c.gameOverRoot);
  c.gameOverRoot.setParent(root);
  addFullScreenWidget(c.gameOverRoot);
  c.gameOverRoot.addComponent(BlockInputEvents);

  const vs2 = view.getVisibleSize();
  const dim = solidSpriteNode(
    'Dim',
    Math.max(2400, vs2.width * 2.2),
    Math.max(3200, vs2.height * 2.2),
    new Color(0, 0, 0, 200),
  );
  dim.setParent(c.gameOverRoot);
  dim.setPosition(0, 0, 0);

  c.timeoutLabel = makeLabel(c.gameOverRoot, 'Timeout', 'TIME OUT…', 40, 120);
  c.overScoreLabel = makeLabel(c.gameOverRoot, 'OverScore', 'Очки: 0', 32, 40);
  c.overBestLabel = makeLabel(c.gameOverRoot, 'OverBest', 'Рекорд: 0', 28, -30);

  const btnN = new Node('TryAgain');
  uiLayer(btnN);
  btnN.setParent(c.gameOverRoot);
  btnN.setPosition(0, -200, 0);
  btnN.addComponent(UITransform).setContentSize(260, 72);
  const btnBg = solidSpriteNode('BtnBg', 260, 72, C_BTN);
  btnBg.setParent(btnN);
  const btn = btnN.addComponent(Button);
  btn.target = btnBg;
  btn.transition = Button.Transition.COLOR;
  const spr = btnBg.getComponent(Sprite)!;
  btn.normalColor = spr.color.clone();
  btn.pressedColor = new Color(40, 130, 80, 255);
  btn.hoverColor = btn.normalColor;
  btn.disabledColor = new Color(120, 120, 120, 200);
  makeLabel(btnN, 'BtnTxt', 'TRY AGAIN', 30, 0);
  c.tryAgainButton = btn;

  c.gameOverRoot.active = false;
}

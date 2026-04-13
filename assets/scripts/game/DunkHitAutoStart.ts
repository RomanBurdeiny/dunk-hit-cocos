import {
  _decorator,
  Camera,
  Canvas,
  Component,
  director,
  Layers,
  Node,
  UITransform,
  view,
  Widget,
} from 'cc';
import { DunkGameController } from './DunkGameController';
import { disableAllCamerasExcept, ensureCanvasCamera } from './runtimeUiFactory';
import { applyResponsiveDesignResolution } from './viewSizing';

const { ccclass, property } = _decorator;

/**
 * Подвесьте на **любой** узел сцены (например пустой `Game` в корне).
 * При загрузке создаёт `DunkHitRoot` с Canvas, камерой и `DunkGameController` — можно не трогать инспектор полей.
 */
@ccclass('DunkHitAutoStart')
export class DunkHitAutoStart extends Component {
  @property
  rootName = 'DunkHitRoot';

  onLoad(): void {
    /** Кадр 0: сцена / view иногда ещё не готовы — повторяем на следующем тике. */
    this.scheduleOnce(() => this.bootstrapOnce(), 0);
  }

  private bootstrapOnce(): void {
    const scene = this.node.scene ?? director.getScene();
    if (!scene) {
      console.error('[DunkHitAutoStart] Нет сцены (scene == null). Сохраните узел с этим скриптом в сцене и сделайте её Launch Scene.');
      return;
    }

    let root = scene.getChildByName(this.rootName);
    if (!root) {
      root = new Node(this.rootName);
      root.layer = Layers.Enum.UI_2D;
      scene.addChild(root);
    }

    applyResponsiveDesignResolution();
    let tr = root.getComponent(UITransform);
    if (!tr) tr = root.addComponent(UITransform);
    const vs = view.getVisibleSize();
    /** Без размера Canvas = 0×0 → весь UI невидим (Draw call ≈ 1). */
    tr.setContentSize(Math.max(100, vs.width), Math.max(100, vs.height));
    /** Якорь по центру: (0,0) узла = центр экрана; иначе весь UI съезжает (центр «становится» правым краем). */
    tr.anchorX = 0.5;
    tr.anchorY = 0.5;
    root.setPosition(0, 0, 0);
    if (!root.getComponent(Widget)) {
      const w = root.addComponent(Widget);
      w.isAlignTop = w.isAlignBottom = w.isAlignLeft = w.isAlignRight = true;
      w.top = w.bottom = w.left = w.right = 0;
      w.alignMode = Widget.AlignMode.ON_WINDOW_RESIZE;
    }

    if (!root.getComponent(Canvas)) root.addComponent(Canvas);

    ensureCanvasCamera(root);

    let uiCam: Camera | null = null;
    for (let i = 0; i < root.children.length; i++) {
      uiCam = root.children[i]!.getComponent(Camera);
      if (uiCam) break;
    }
    if (uiCam) {
      uiCam.enabled = true;
      disableAllCamerasExcept(scene, uiCam);
    } else {
      console.error('[DunkHitAutoStart] Не найдена камера под Canvas — проверьте ensureCanvasCamera.');
    }

    if (!root.getComponent(DunkGameController)) {
      root.addComponent(DunkGameController);
    }
  }
}

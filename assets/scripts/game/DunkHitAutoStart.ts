import { _decorator, Camera, Canvas, Component, Layers, Node, UITransform } from 'cc';
import { DunkGameController } from './DunkGameController';
import { disableAllCamerasExcept, ensureCanvasCamera } from './runtimeUiFactory';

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
    const scene = this.node.scene;
    if (!scene) return;

    let root = scene.getChildByName(this.rootName);
    if (!root) {
      root = new Node(this.rootName);
      root.layer = Layers.Enum.UI_2D;
      scene.addChild(root);
    }

    if (!root.getComponent(UITransform)) root.addComponent(UITransform);
    if (!root.getComponent(Canvas)) root.addComponent(Canvas);

    ensureCanvasCamera(root);

    let uiCam: Camera | null = null;
    for (let i = 0; i < root.children.length; i++) {
      uiCam = root.children[i]!.getComponent(Camera);
      if (uiCam) break;
    }
    if (uiCam) {
      disableAllCamerasExcept(scene, uiCam);
    }

    if (!root.getComponent(DunkGameController)) {
      root.addComponent(DunkGameController);
    }
  }
}

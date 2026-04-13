/**
 * Минимальные типы для IDE (VS Code / Cursor), пока нет сгенерированного `temp/` из Cocos Creator.
 * После открытия проекта в редакторе движок подставит полные декларации; этот файл можно оставить или удалить.
 */
declare module 'cc' {
  export namespace _decorator {
    /** Достаточно для IDE; точные сигнатуры даёт движок после генерации `temp/`. */
    export function ccclass(name?: string): any;
    export function property(...args: unknown[]): any;
  }

  export class Color {
    static WHITE: Color;
    constructor(r?: number, g?: number, b?: number, a?: number);
    r: number;
    g: number;
    b: number;
    a: number;
    clone(): Color;
  }

  export class Vec3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    clone(): Vec3;
    set(x: number, y?: number, z?: number): Vec3;
    multiplyScalar(scale: number): Vec3;
  }

  export class Component {
    /** Ссылается на CCNode ниже — допустимая отложенная ссылка на класс этого же модуля. */
    readonly node: CCNode;
    destroy(): void;
    onLoad?(): void;
    start?(): void;
    update?(dt: number): void;
    onDestroy?(): void;
    unschedule(callback_fn: (...args: unknown[]) => void): void;
    scheduleOnce(callback_fn: (...args: unknown[]) => void, delay?: number): void;
    addComponent<T extends Component>(ctor: new (...args: unknown[]) => T): T;
  }

  /**
   * Не называем класс `Node`: иначе возможно слияние с DOM `Node` из `lib.dom`.
   */
  export class CCNode {
    active: boolean;
    layer: number;
    /** Поворот вокруг Z (2D), градусы. */
    angle: number;
    scale: Vec3;
    scene: CCNode | null;
    parent: CCNode | null;
    children: CCNode[];
    constructor(name?: string);
    addComponent<T extends Component>(ctor: new (...args: unknown[]) => T): T;
    on(eventType: unknown, callback: unknown, target?: unknown, useCapture?: unknown): void;
    off(eventType: unknown, callback: unknown, target?: unknown): void;
    setScale(x: number | Vec3, y?: number, z?: number): void;
    setWorldPosition(pos: Vec3 | number, y?: number, z?: number): void;
    setPosition(x: number | Vec3, y?: number, z?: number): void;
    setParent(parent: CCNode | null, siblingIndex?: number): void;
    setSiblingIndex(index: number): void;
    getSiblingIndex(): number;
    getComponent<T extends Component>(ctor: new (...args: unknown[]) => T): T | null;
    getChildByName(name: string): CCNode | null;
    addChild(child: CCNode): void;
    destroy(): void;
  }

  export class Button extends Component {
    static readonly EventType: { readonly CLICK: string };
    static Transition: { readonly NONE: number; readonly COLOR: number };
    transition: number;
    target: CCNode | null;
    normalColor: Color;
    pressedColor: Color;
    hoverColor: Color;
    disabledColor: Color;
    node: CCNode;
  }

  export class Label extends Component {
    static HorizontalAlign: { readonly CENTER: number };
    static VerticalAlign: { readonly CENTER: number };
    static Overflow: { readonly SHRINK: number; readonly RESIZE_HEIGHT: number; readonly NONE: number };
    string: string;
    node: CCNode;
    fontSize: number;
    lineHeight: number;
    horizontalAlign: number;
    verticalAlign: number;
    color: Color;
    isBold: boolean;
    enableWrapText: boolean;
    overflow: number;
  }

  export class Sprite extends Component {
    static SizeMode: { readonly CUSTOM: number; readonly RAW: number };
    sizeMode: number;
    spriteFrame: SpriteFrame | null;
    color: Color;
  }

  /** Динамическая загрузка из папки assets/resources (путь без расширения). */
  export const resources: {
    load<T>(
      path: string,
      type: new (...args: unknown[]) => T,
      onComplete: (err: Error | null, asset: T | null) => void,
    ): void;
  };

  export class Rect {
    constructor(x?: number, y?: number, width?: number, height?: number);
    x: number;
    y: number;
    width: number;
    height: number;
  }

  export class Size {
    constructor(width?: number, height?: number);
    width: number;
    height: number;
  }

  export class Vec2 {
    constructor(x?: number, y?: number);
    x: number;
    y: number;
  }

  export class ImageAsset {
    reset(opts: { width: number; height: number; format: number }): void;
    uploadData(data: Uint8Array): void;
  }

  export class Texture2D {
    width: number;
    height: number;
    image?: ImageAsset;
  }

  export class SpriteFrame {
    texture: Texture2D | null;
    rect: Rect;
    offset: Vec2;
    originalSize: Size;
    packable: boolean;
    constructor();
    static createWithImage(image: ImageAsset): SpriteFrame;
  }

  /** Залитые прямоугольники UI без текстур (обход багов PixelFormat / ImageAsset в 3.8). */
  export class Graphics extends Component {
    fillColor: Color;
    strokeColor: Color;
    lineWidth: number;
    clear(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    /** Углы в радианах; counterclockwise — как в Canvas (false = по часовой). */
    arc(cx: number, cy: number, r: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
    quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
    rect(x: number, y: number, w: number, h: number): void;
    /** Центр (ox, oy), радиус r — мяч/UI-окружности. */
    circle(ox: number, oy: number, r: number): void;
    fill(): void;
    stroke(): void;
  }

  export class UITransform extends Component {
    width: number;
    height: number;
    anchorX: number;
    anchorY: number;
    setContentSize(w: number, h: number): void;
  }

  export class Canvas extends Component {
    cameraComponent: Camera | null;
    alignCanvasWithScreen: boolean;
  }

  export class Camera extends Component {
    static ProjectionType: { readonly ORTHO: number };
    static ClearFlag: { readonly SOLID_COLOR: number; readonly DEPTH_ONLY: number };
    enabled: boolean;
    priority: number;
    projection: number;
    orthoHeight: number;
    near: number;
    far: number;
    clearFlags: number;
    clearColor: Color;
    visibility: number;
  }

  export class Widget extends Component {
    static AlignMode: { readonly ON_WINDOW_RESIZE: number };
    alignMode: number;
    isAlignTop: boolean;
    isAlignBottom: boolean;
    isAlignLeft: boolean;
    isAlignRight: boolean;
    top: number;
    bottom: number;
    left: number;
    right: number;
  }

  export class BlockInputEvents extends Component {}

  export namespace Layers {
    export const Enum: { readonly UI_2D: number };
  }

  export class UIOpacity extends Component {
    opacity: number;
  }

  export class ParticleSystem2D extends Component {
    custom: boolean;
    spriteFrame: SpriteFrame | null;
    duration: number;
    emissionRate: number;
    resetSystem(): void;
    stopSystem(): void;
  }

  export class EventTouch {}

  /** Имя `Input` совпадает с DOM; держим API движка в объектном литерале без merge интерфейса. */
  export const input: {
    on(type: unknown, callback: unknown, target?: unknown): void;
    off(type: unknown, callback: unknown, target?: unknown): void;
  };

  /** Свойство перечисления touch — не переименовываем (совпадает с `cc`). */
  export const Input: {
    EventType: { readonly TOUCH_START: unknown; readonly MOUSE_DOWN: unknown };
  };

  export class ResolutionPolicy {
    static SHOW_ALL: number;
  }

  export const view: {
    setDesignResolutionSize(width: number, height: number, resolutionPolicy: ResolutionPolicy | number): void;
    getVisibleSize(): { width: number; height: number };
    on(type: string, callback: (...args: unknown[]) => void, target?: unknown): void;
    off(type: string, callback: (...args: unknown[]) => void, target?: unknown): void;
  };

  export const sys: {
    localStorage: Storage;
  };

  export const director: {
    getScene(): CCNode | null;
  };

  export function tween<T>(target: T): Tween<T>;

  export class Tween<T = unknown> {
    static stopAllByTarget(target: unknown): void;
    to(duration: number, props: Record<string, unknown>, opts?: unknown): Tween<T>;
    by(duration: number, props: Record<string, unknown>, opts?: unknown): Tween<T>;
    delay(duration: number): Tween<T>;
    call(cb: () => void): Tween<T>;
    repeat(count: number, inner?: Tween<T>): Tween<T>;
    repeatForever(inner?: Tween<T>): Tween<T>;
    start(): Tween<T>;
    stop(): void;
  }

  /** `import { Node } from 'cc'` — конструктор сценового узла. */
  export { CCNode as Node };
}

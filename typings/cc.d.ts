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

  export class Component {
    readonly node: Node;
    onLoad?(): void;
    start?(): void;
    update?(dt: number): void;
    onDestroy?(): void;
    unschedule(callback_fn: (...args: unknown[]) => void): void;
    scheduleOnce(callback_fn: (...args: unknown[]) => void, delay?: number): void;
    addComponent<T extends Component>(ctor: new (...args: unknown[]) => T): T;
  }

  export class Scene {
    getChildByName(name: string): Node | null;
    addChild(node: Node): void;
  }

  export class Node {
    active: boolean;
    scale: Vec3;
    scene: Scene | null;
    parent: Node | null;
    children: Node[];
    on(eventType: unknown, callback: unknown, target?: unknown, useCapture?: unknown): void;
    off(eventType: unknown, callback: unknown, target?: unknown): void;
    setScale(x: number | Vec3, y?: number, z?: number): void;
    setWorldPosition(pos: Vec3 | number, y?: number, z?: number): void;
    setPosition(x: number | Vec3, y?: number, z?: number): void;
    setParent(parent: Node | null, siblingIndex?: number): void;
    setSiblingIndex(index: number): void;
    getComponent<T extends Component>(ctor: new (...args: unknown[]) => T): T | null;
    getChildByName(name: string): Node | null;
    destroy(): void;
  }

  export class Button extends Component {
    static readonly EventType: { readonly CLICK: string };
    static Transition: { readonly COLOR: number };
    transition: number;
    target: Node | null;
    normalColor: Color;
    pressedColor: Color;
    hoverColor: Color;
    disabledColor: Color;
    node: Node;
  }

  export class Label extends Component {
    static HorizontalAlign: { readonly CENTER: number };
    static VerticalAlign: { readonly CENTER: number };
    static Overflow: { readonly SHRINK: number; readonly RESIZE_HEIGHT: number; readonly NONE: number };
    string: string;
    node: Node;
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
    static SizeMode: { readonly CUSTOM: number };
    sizeMode: number;
    spriteFrame: SpriteFrame | null;
    color: Color;
  }

  export class SpriteFrame {
    texture: unknown;
    packable: boolean;
    static createWithImage(image: ImageAsset): SpriteFrame;
  }

  export class ImageAsset {
    static PixelFormat: { readonly RGBA8888: number };
    reset(opts: { width: number; height: number; format: number }): void;
    uploadData(data: Uint8Array): void;
  }

  export class Texture2D {}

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
    resetSystem(): void;
    stopSystem(): void;
  }

  export class Color {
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
  }

  export class EventTouch {}

  export const input: {
    on(type: unknown, callback: unknown, target?: unknown): void;
    off(type: unknown, callback: unknown, target?: unknown): void;
  };

  export const Input: {
    EventType: { readonly TOUCH_START: unknown };
  };

  export const view: {
    getVisibleSize(): { width: number; height: number };
    on(type: string, callback: (...args: unknown[]) => void, target?: unknown): void;
    off(type: string, callback: (...args: unknown[]) => void, target?: unknown): void;
  };

  export const sys: {
    localStorage: Storage;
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
}

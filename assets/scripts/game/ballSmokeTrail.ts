import {
  Color,
  ImageAsset,
  Node,
  ParticleSystem2D,
  Rect,
  resources,
  Size,
  SpriteFrame,
  Texture2D,
  UITransform,
  Vec2,
} from 'cc';

/** Поля 2D-частиц в рантайме Cocos 3.8 (в typings частично). */
type Ps2 = ParticleSystem2D & {
  /** Без `true` движок ждёт .plist и игнорирует spriteFrame / emissionRate и т.д. */
  custom?: boolean;
  duration?: number;
  emissionRate?: number;
  life?: number;
  lifeVar?: number;
  totalParticles?: number;
  angle?: number;
  angleVar?: number;
  speed?: number;
  speedVar?: number;
  startColor?: Color;
  endColor?: Color;
  startSize?: number;
  endSize?: number;
  startSpin?: number;
  endSpin?: number;
  endSpinVar?: number;
  gravity?: Vec2;
  spriteFrame?: SpriteFrame | null;
};

/**
 * Хвост дыма за мячом: ParticleSystem2D на том же родителе, что и мяч (слой UI_2D).
 * Без spriteFrame частицы не рисуются — подгружаем `resources/ball` как мягкую круглую текстуру.
 */
export function ensureBallSmokeTrail(parent: Node, ballNode: Node, layer: number): ParticleSystem2D {
  let n = parent.getChildByName('BallSmokeTrail');
  if (n) {
    const existing = n.getComponent(ParticleSystem2D);
    if (existing) {
      const ps0 = existing as Ps2;
      ps0.custom = true;
      ensureParticleTexture(ps0, n);
      return existing;
    }
  }

  n = new Node('BallSmokeTrail');
  n.layer = layer;
  n.setParent(parent);
  const bi = ballNode.getSiblingIndex();
  n.setSiblingIndex(Math.max(0, bi - 1));

  const tr = n.addComponent(UITransform);
  tr.setContentSize(8, 8);
  tr.anchorX = 0.5;
  tr.anchorY = 0.5;

  const ps = n.addComponent(ParticleSystem2D) as Ps2;
  ps.custom = true;
  ps.duration = -1;
  ps.emissionRate = 0;
  ps.life = 0.55;
  ps.lifeVar = 0.28;
  ps.totalParticles = 90;
  ps.angle = 90;
  ps.angleVar = 40;
  ps.speed = 36;
  ps.speedVar = 18;
  ps.startColor = new Color(210, 212, 225, 200);
  ps.endColor = new Color(130, 132, 145, 0);
  ps.startSize = 12;
  ps.endSize = 26;
  ps.startSpin = 0;
  ps.endSpin = 0;
  ps.endSpinVar = 35;
  ps.gravity = new Vec2(0, 10);

  ensureParticleTexture(ps, n);
  return ps as ParticleSystem2D;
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

function ensureParticleTexture(ps: Ps2, holder: Node): void {
  if (ps.spriteFrame) return;

  const apply = (sf: SpriteFrame | null): void => {
    if (!sf || !holder.parent) return;
    ps.spriteFrame = sf;
    ps.resetSystem();
  };

  resources.load('ball', ImageAsset, (errImg, img) => {
    if (!errImg && img) {
      try {
        apply(SpriteFrame.createWithImage(img));
        if (ps.spriteFrame) return;
      } catch {
        /* Texture2D / SpriteFrame */
      }
    }
    resources.load('ball', Texture2D, (errTex, tex) => {
      if (!errTex && tex) {
        try {
          apply(spriteFrameFromTexture(tex));
          if (ps.spriteFrame) return;
        } catch {
          /* SpriteFrame */
        }
      }
      resources.load('ball', SpriteFrame, (errSf, sf) => {
        if (!sf) {
          console.warn('[DunkHit] BallSmokeTrail: нет текстуры ball', errSf ?? errTex ?? errImg);
          return;
        }
        apply(sf);
      });
    });
  });
}

export function setSmokeTrailActive(ps: ParticleSystem2D | null, active: boolean): void {
  if (!ps || !ps.node?.parent) return;
  const p = ps as Ps2;
  p.emissionRate = active ? 38 : 0;
  if (active) {
    ps.resetSystem();
  } else {
    ps.stopSystem();
  }
}

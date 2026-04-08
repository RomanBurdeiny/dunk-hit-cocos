import { Color, Label, Node, Sprite, tween, Tween, UITransform, UIOpacity, Vec3 } from 'cc';
import { GamePhase } from '../core/GamePhase';
import type { GameModelSnapshot } from '../core/GameModel';

const BLUE = new Color(80, 180, 255, 255);
const RED = new Color(255, 90, 90, 255);

/** Отображение: только реакция на снимок модели и координаты объектов (отделение от правил). */
export class GamePresenter {
  constructor(
    private readonly menuRoot: Node,
    private readonly gameOverRoot: Node,
    private readonly tutorialLabel: Label | null,
    private readonly introTapLabel: Label | null,
    private readonly scoreLabel: Label | null,
    private readonly menuBestLabel: Label | null,
    private readonly overScoreLabel: Label | null,
    private readonly overBestLabel: Label | null,
    private readonly timerBarSprite: Sprite | null,
    private readonly timerBarUi: UITransform | null,
    private readonly timerFullWidth: number,
    private readonly timerRoot: Node | null,
    private readonly hoopNode: Node,
    private readonly ballNode: Node,
  ) {}

  sync(snapshot: GameModelSnapshot, ballWorldPos: Vec3, hoopWorldPos: Vec3): void {
    this.menuRoot.active = snapshot.phase === GamePhase.Menu;
    this.gameOverRoot.active = snapshot.phase === GamePhase.GameOver;

    if (this.menuBestLabel) this.menuBestLabel.string = `Рекорд: ${snapshot.bestScore}`;
    if (this.overScoreLabel) this.overScoreLabel.string = `Очки: ${snapshot.score}`;
    if (this.overBestLabel) this.overBestLabel.string = `Рекорд: ${snapshot.bestScore}`;

    const playing = snapshot.phase === GamePhase.Playing;
    this.ballNode.active = snapshot.phase === GamePhase.Menu || playing;
    this.hoopNode.active = playing;

    if (this.scoreLabel) {
      this.scoreLabel.node.active = playing;
      if (playing) this.scoreLabel.string = `${snapshot.score}`;
    }

    if (this.timerRoot) {
      this.timerRoot.active = playing && snapshot.timerActive;
    }

    if (
      this.timerBarSprite &&
      this.timerBarUi &&
      snapshot.timerActive &&
      playing
    ) {
      const ratio = Math.max(0, Math.min(1, snapshot.timerRemaining / snapshot.timerMax));
      this.timerBarUi.width = this.timerFullWidth * ratio;
      this.timerBarSprite.color = snapshot.timerRemaining <= 1.5 ? RED : BLUE;
    }

    if (snapshot.phase === GamePhase.Menu || playing) {
      this.ballNode.setWorldPosition(ballWorldPos);
      if (playing) this.hoopNode.setWorldPosition(hoopWorldPos);
    }

    if (this.introTapLabel) {
      this.introTapLabel.node.active = snapshot.phase === GamePhase.Menu;
    }
  }

  pulseTutorial(active: boolean): void {
    const n = this.tutorialLabel?.node;
    if (!n || !this.tutorialLabel) return;
    Tween.stopAllByTarget(n);
    n.active = active && this.menuRoot.active;
    if (!active || !this.menuRoot.active) return;

    const sx = n.scale.x;
    const sy = n.scale.y;
    const up = new Vec3(sx * 1.06, sy * 1.06, n.scale.z);
    const down = new Vec3(sx * 0.96, sy * 0.96, n.scale.z);
    tween(n)
      .repeatForever(tween(n).to(0.45, { scale: up }).to(0.45, { scale: down }))
      .start();
  }

  flashHoop(): void {
    const n = this.hoopNode;
    Tween.stopAllByTarget(n);
    const s = n.scale.clone();
    tween(n)
      .to(0.06, { scale: new Vec3(s.x * 1.2, s.y * 1.2, s.z) })
      .to(0.12, { scale: s })
      .start();
    const op = n.getComponent(UIOpacity);
    if (op) {
      Tween.stopAllByTarget(op);
      tween(op).to(0.08, { opacity: 160 }).to(0.15, { opacity: 255 }).start();
    }
  }
}

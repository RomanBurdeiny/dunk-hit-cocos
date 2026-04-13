import { ResolutionPolicy, view } from 'cc';

/** Логический кадр под вертикальный макет; при повороте экрана поля по краям, без обрезки игры. */
const DESIGN_W = 720;
const DESIGN_H = 1280;

export function applyResponsiveDesignResolution(): void {
  view.setDesignResolutionSize(DESIGN_W, DESIGN_H, ResolutionPolicy.SHOW_ALL);
}

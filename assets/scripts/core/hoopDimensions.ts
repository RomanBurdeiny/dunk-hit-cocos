/**
 * Масштабы мяча и кольца: внутренний диаметр стандартного NBA ~18", мяч ~9.5" → ~1.9:1.
 * Единый источник для хитбокса, коллизий и отрисовки.
 */
export const BALL_DIAMETER = 56;

/** Внутренний диаметр проёма / диаметр мяча (регулямент ~1.89). */
export const RIM_INNER_DIAM_TO_BALL = 1.9;

/** Половина внутреннего проёма по X (центр мяча может пройти в пределах ±RIM_OPEN_HALF при вертикале). */
export const RIM_OPEN_HALF = (BALL_DIAMETER * RIM_INNER_DIAM_TO_BALL) * 0.5;

/**
 * Полуширина хитбокса кольца (щит + обод). Должно быть достаточно, чтобы сегменты обода не вырождались.
 */
export const HOOP_HIT_HALF_WIDTH = 110;

export const HOOP_HIT_HALF_HEIGHT = Math.round(62 * 1.25);

/** Размер узла спрайта/вектора кольца в UI. */
export const HOOP_VISUAL_W = Math.ceil(RIM_OPEN_HALF * 2.48 + 88);
export const HOOP_VISUAL_H = Math.ceil(HOOP_VISUAL_W * ((118 * 1.25) / (104 * 1.25)));

/**
 * Distance from hoop node anchor to rim opening center, **toward the playfield** (screen center).
 * Right hoop: opening shifts left (-X); left hoop: opening shifts right (+X). Signs applied in GameLayout.
 * Vector rim art uses the same offset in local space (paintHoopGraphic). Use 0 if the rim is sprite-centered.
 */
export const HOOP_RIM_OFFSET_FROM_ANCHOR_X = 34;

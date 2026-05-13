/**
 * Booster constants — ported verbatim from the pachinkoparadise component
 * library so the canvas pipeline produces visually identical output.
 *
 * Source: /games/pachinkoparadise/src/components/booster/constants.ts
 *
 * The only intentional change is the `BallColors` import: instead of
 * pulling from the project's `config/bets`, we declare a local copy of
 * the enum so this POC can stand alone.
 */

/**
 * Mirrors the production `BallColors` enum but expressed as a `const`
 * object so the project's `erasableSyntaxOnly` TS check stays happy
 * (real `enum` declarations leave runtime artifacts).
 *
 * Usage on the call site is the same: `BallColors.Blue` resolves to
 * the string `"blue"`, and `BallColors` doubles as the union type.
 */
export const BallColors = {
  Blue: "blue",
  Green: "green",
  Yellow: "yellow",
  Pink: "pink",
} as const;
export type BallColors = (typeof BallColors)[keyof typeof BallColors];

export const SVG_VIEW_W = 32;
export const SVG_VIEW_H = 25;

export const MULTIPLIER = "x";

export const TEXT_FONT_SIZE_RATIO_OF_VIEW_H = 0.96 as const;
export const TEXT_FONT_SIZE_U = SVG_VIEW_H * TEXT_FONT_SIZE_RATIO_OF_VIEW_H;

export const TEXT_BASELINE_Y = SVG_VIEW_H / 2 + 1;
export const GRADIENT_Y_BOTTOM = TEXT_BASELINE_Y + TEXT_FONT_SIZE_U * 0.52;
export const GRADIENT_Y_TOP = TEXT_BASELINE_Y - TEXT_FONT_SIZE_U * 0.58;

export const STROKE_MASK_WIDTH = 3;

export type GradientStop = { offset: string; color: string };

export const ACTIVE_FILL_GRADIENT: Record<BallColors, { stops: GradientStop[] }> =
  {
    [BallColors.Blue]: {
      stops: [
        { offset: "2.75%", color: "#FFB018" },
        { offset: "97.84%", color: "#FFED76" },
      ],
    },
    [BallColors.Green]: {
      stops: [
        { offset: "2.69%", color: "#FFAB08" },
        { offset: "97.85%", color: "#FFF34B" },
      ],
    },
    [BallColors.Yellow]: {
      stops: [
        { offset: "2.69%", color: "#FFAB08" },
        { offset: "97.85%", color: "#FFF34B" },
      ],
    },
    [BallColors.Pink]: {
      stops: [
        { offset: "2.69%", color: "#FFAB08" },
        { offset: "97.85%", color: "#FFF34B" },
      ],
    },
  };

export const INACTIVE_FILL: Record<BallColors, string> = {
  [BallColors.Blue]: "hsla(48, 99%, 55%, 1)",
  [BallColors.Green]: "hsla(48, 98%, 55%, 1)",
  [BallColors.Yellow]: "hsla(48, 98%, 55%, 1)",
  [BallColors.Pink]: "hsla(48, 98%, 55%, 1)",
};

export const INACTIVE_BORDER: Record<BallColors, string> = {
  [BallColors.Blue]: "hsla(210, 100%, 19%, 1)",
  [BallColors.Green]: "hsla(138, 100%, 11%, 1)",
  [BallColors.Yellow]: "hsla(26, 100%, 14%, 1)",
  [BallColors.Pink]: "hsla(335, 100%, 21%, 1)",
};

export const BORDER_GRADIENT: Record<BallColors, { stops: GradientStop[] }> = {
  [BallColors.Blue]: {
    stops: [
      { offset: "0%", color: "#001748" },
      { offset: "56.59%", color: "#015988" },
      { offset: "100%", color: "#001748" },
    ],
  },
  [BallColors.Green]: {
    stops: [
      { offset: "0%", color: "#153000" },
      { offset: "52.26%", color: "#217000" },
      { offset: "100%", color: "#153000" },
    ],
  },
  [BallColors.Yellow]: {
    stops: [
      { offset: "0%", color: "#3A2300" },
      { offset: "50.28%", color: "#A25D00" },
      { offset: "100%", color: "#3A2300" },
    ],
  },
  [BallColors.Pink]: {
    stops: [
      { offset: "0%", color: "#510102" },
      { offset: "60.13%", color: "#C10459" },
      { offset: "100%", color: "#510102" },
    ],
  },
};

export type BlobShadowFlood = { floodColor: string; floodOpacity: string };

export function blobFloodToCssColor(f: BlobShadowFlood): string {
  const pct = Math.round(Number(f.floodOpacity) * 100);
  if (!Number.isFinite(pct)) return "transparent";
  return `color-mix(in srgb, ${f.floodColor} ${pct}%, transparent)`;
}

export const BLOB_SHADOW_FLOOD: Record<
  BallColors,
  { active: BlobShadowFlood; inactive: BlobShadowFlood }
> = {
  [BallColors.Blue]: {
    active: { floodColor: "hsla(209, 100%, 14%, 1)", floodOpacity: "0.3" },
    inactive: { floodColor: "rgba(0, 38, 73, 0.80)", floodOpacity: "0.3" },
  },
  [BallColors.Green]: {
    active: { floodColor: "rgba(0, 62, 11, 0.80)", floodOpacity: "0.3" },
    inactive: { floodColor: "rgba(0, 62, 11, 0.80)", floodOpacity: "0.3" },
  },
  [BallColors.Yellow]: {
    active: { floodColor: "rgba(54, 35, 0, 0.80)", floodOpacity: "0.3" },
    inactive: { floodColor: "rgba(54, 35, 0, 0.80)", floodOpacity: "0.3" },
  },
  [BallColors.Pink]: {
    active: { floodColor: "rgba(77, 0, 0, 0.80)", floodOpacity: "0.3" },
    inactive: { floodColor: "rgba(77, 0, 0, 0.80)", floodOpacity: "0.3" },
  },
};

export const BORDER_RING_FLOOD: BlobShadowFlood = {
  floodColor: "rgba(0, 0, 0, 0.35)",
  floodOpacity: "1",
};

export const BORDER_SHADOW = { dx: 0.5, dy: 2, blur: 0 } as const;

export const BLOB_SHADOW = { dx: 1.2, dy: 1.2, blur: 0, spread: 3 } as const;

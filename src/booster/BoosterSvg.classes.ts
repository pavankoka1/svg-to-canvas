import styles from "./Booster.module.css";

/**
 * Resolved CSS-module class names for the booster SVG.
 *
 * Exposed in a non-component file so the canvas rasterizer can read
 * them at import time (and ESLint's `react-refresh/only-export-components`
 * rule stays happy: `BoosterSvg.tsx` only exports components).
 */
export const BOOSTER_CLASS_NAMES = {
  svg: styles.booster__svg,
  value: styles.booster__value,
  sign: styles.booster__sign,
} as const;

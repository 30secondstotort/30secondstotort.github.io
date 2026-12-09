export const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True for a mouse or a trackpad, false for touch screens. */
export const hasFinePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

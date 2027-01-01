export const MOTION_VARIANTS = {
  page: 'motion-page',
  pageStagger: 'motion-page-stagger',
  card: {
    stat: 'motion-card motion-card--stat',
    content: 'motion-card motion-card--content',
  },
  button: {
    primary: 'motion-button motion-button--primary',
    secondary: 'motion-button motion-button--secondary',
    icon: 'motion-button motion-button--icon',
  },
  tab: 'motion-tab',
  navigation: 'motion-navigation',
  menu: 'motion-menu',
  dialog: 'motion-dialog',
  backdrop: 'motion-backdrop',
  drawer: 'motion-drawer',
  progress: 'motion-progress',
  chart: 'motion-chart',
  loading: 'motion-loading',
  feedback: 'motion-feedback',
  ambient: 'motion-ambient',
} as const;

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const MOTION_INTENSITY = {
  scene: {
    ambientParallaxX: 0.11,
    ambientParallaxY: 0.07,
    ambientDriftX: 0.025,
    ambientDriftY: 0.018,
    ambientParticleRotation: 0.008,
    ambientWireRotationX: 0.0007,
    ambientWireRotationY: 0.0009,
    ambientWireFloat: 0.16,
    ambientWireFloatSpeed: 0.28,
    roadmapCoreRotation: 0.22,
    roadmapCoreNod: 0.09,
    roadmapCoreNodSpeed: 0.32,
    roadmapArcRotation: 0.07,
    roadmapOrbitRotation: 0.1,
    roadmapFloat: 0.025,
    roadmapFloatSpeed: 0.7,
    tutorPointerYaw: 0.22,
    tutorPointerPitch: 0.15,
    tutorFloat: 0.055,
    tutorFloatSpeed: 1.2,
    tutorHaloRotation: 0.18,
  },
} as const;

export type MotionDuration = 'data';
export type MotionEasing = 'emphasized';

const durationTokens: Record<MotionDuration, string> = {
  data: '--motion-duration-data',
};

const easingTokens: Record<MotionEasing, string> = {
  emphasized: '--motion-easing-emphasized',
};

export function parseMotionTime(value: string): number | null {
  const match = /^\s*(-?(?:\d+\.?\d*|\.\d+))(ms|s)\s*$/i.exec(value);
  if (!match) return null;
  const amount = Number(match[1]);
  return Number.isFinite(amount) ? amount * (match[2].toLowerCase() === 's' ? 1000 : 1) : null;
}

export function cubicBezierProgress(
  progress: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  if (![progress, x1, y1, x2, y2].every(Number.isFinite) || x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) {
    throw new RangeError('Motion easing requires finite values and x control points between 0 and 1.');
  }
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;

  const sample = (time: number, first: number, second: number) => {
    const inverse = 1 - time;
    return 3 * inverse * inverse * time * first + 3 * inverse * time * time * second + time ** 3;
  };

  let low = 0;
  let high = 1;
  for (let iteration = 0; iteration < 20; iteration += 1) {
    const midpoint = (low + high) / 2;
    if (sample(midpoint, x1, x2) < progress) low = midpoint;
    else high = midpoint;
  }
  return sample((low + high) / 2, y1, y2);
}

function readMotionToken(token: string): string {
  if (typeof document === 'undefined') {
    throw new Error(`Motion token "${token}" can only be read in a browser.`);
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!value) throw new Error(`Required motion token "${token}" is missing from motion.css.`);
  return value;
}

export function motionDurationMs(name: MotionDuration): number {
  const value = parseMotionTime(readMotionToken(durationTokens[name]));
  if (value === null || value < 0) {
    throw new Error(`Motion duration token "${durationTokens[name]}" must be a non-negative CSS time.`);
  }
  return value;
}

function motionEasing(name: MotionEasing): [number, number, number, number] {
  const value = readMotionToken(easingTokens[name]);
  const match = /^cubic-bezier\(\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*\)$/i.exec(value);
  if (!match) throw new Error(`Motion easing token "${easingTokens[name]}" must be a cubic-bezier curve.`);
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function readMotionIntensity(name: string): number {
  const value = Number.parseFloat(readMotionToken(`--motion-intensity-${name}`));
  if (!Number.isFinite(value)) throw new Error(`Motion intensity token "${name}" must be numeric.`);
  return value;
}

export function animateMotionValue(
  from: number,
  to: number,
  onValue: (value: number) => void,
  duration: MotionDuration = 'data'
): () => void {
  if (prefersReducedMotion()) {
    onValue(to);
    return () => undefined;
  }

  const durationMs = motionDurationMs(duration);
  if (durationMs === 0) {
    onValue(to);
    return () => undefined;
  }

  const [x1, y1, x2, y2] = motionEasing('emphasized');
  const startedAt = performance.now();
  let frameId = 0;
  let cancelled = false;

  const update = (time: number) => {
    if (cancelled) return;
    const progress = Math.min(1, Math.max(0, (time - startedAt) / durationMs));
    const easedProgress = cubicBezierProgress(progress, x1, y1, x2, y2);
    onValue(from + (to - from) * easedProgress);
    if (progress < 1) frameId = requestAnimationFrame(update);
    else onValue(to);
  };

  frameId = requestAnimationFrame(update);
  return () => {
    cancelled = true;
    if (frameId) cancelAnimationFrame(frameId);
  };
}

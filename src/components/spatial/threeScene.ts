import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Scene, WebGLRenderer } from 'three';
import { REDUCED_MOTION_QUERY } from '../../motion/motion';

export type ThreeModule = typeof import('three');

export interface SpatialSceneController {
  render: (time: number, reducedMotion: boolean) => void;
  resize?: (width: number, height: number) => void;
  pointerMove?: (x: number, y: number) => void;
  themeChanged?: () => void;
  dispose: () => void;
}

export type SpatialSceneFactory = (
  THREE: ThreeModule,
  canvas: HTMLCanvasElement
) => SpatialSceneController | null;

export function createSpatialRenderer(
  THREE: ThreeModule,
  canvas: HTMLCanvasElement
): WebGLRenderer | null {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: window.innerWidth >= 768,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    return renderer;
  } catch (error) {
    console.warn('PathCraft spatial scene is unavailable; showing its static fallback.', error);
    return null;
  }
}

export function disposeSpatialScene(
  THREE: ThreeModule,
  scene: Scene,
  renderer: WebGLRenderer
) {
  scene.traverse((object) => {
    if ('geometry' in object && object.geometry instanceof THREE.BufferGeometry) {
      object.geometry.dispose();
    }

    if (!('material' in object)) return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    materials.forEach((material) => {
      if (!(material instanceof THREE.Material)) return;
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      material.dispose();
    });
  });
  renderer.dispose();
}

export function useSpatialScene(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  factory: SpatialSceneFactory,
  animate = true
) {
  const [ready, setReady] = useState(false);
  const factoryRef = useRef(factory);
  factoryRef.current = factory;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let frameId = 0;
    let visible = typeof IntersectionObserver === 'undefined';
    let controller: SpatialSceneController | null = null;
    const host = canvas.parentElement || canvas;
    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);

    const stop = () => {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const draw = (time: number) => {
      frameId = 0;
      if (!controller || cancelled || document.hidden || !visible) return;
      controller.render(time, reducedMotion.matches || !animate);
      if (!reducedMotion.matches && animate) frameId = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!controller || cancelled || document.hidden || !visible) return;
      if (reducedMotion.matches || !animate) {
        stop();
        controller.render(performance.now(), true);
      } else if (!frameId) {
        frameId = requestAnimationFrame(draw);
      }
    };

    const resize = () => {
      if (!controller) return;
      const bounds = host.getBoundingClientRect();
      controller.resize?.(Math.max(1, bounds.width), Math.max(1, bounds.height));
      if (visible && !document.hidden && (reducedMotion.matches || !animate)) {
        controller.render(performance.now(), true);
      }
    };

    const handleThemeChange = () => {
      if (!controller) return;
      controller.themeChanged?.();
      if (visible && !document.hidden && (reducedMotion.matches || !animate)) {
        controller.render(performance.now(), true);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const handleReducedMotion = () => {
      stop();
      start();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || reducedMotion.matches || !animate || !controller) return;
      const bounds = canvas.getBoundingClientRect();
      controller.pointerMove?.(
        ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * 2 - 1,
        ((event.clientY - bounds.top) / Math.max(1, bounds.height)) * 2 - 1
      );
    };

    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              visible = Boolean(entry?.isIntersecting);
              if (visible) start();
              else stop();
            },
            { threshold: 0.01, rootMargin: '80px' }
          );
    observer?.observe(host);

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    resizeObserver?.observe(host);
    if (!resizeObserver) window.addEventListener('resize', resize);

    const themeObserver = new MutationObserver(handleThemeChange);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    reducedMotion.addEventListener('change', handleReducedMotion);

    void import('three')
      .then((THREE) => {
        if (cancelled) return;
        controller = factoryRef.current(THREE, canvas);
        if (!controller) {
          setReady(false);
          return;
        }
        controller.themeChanged?.();
        resize();
        setReady(true);
        start();
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.warn('Unable to load the PathCraft spatial scene; showing its static fallback.', error);
        setReady(false);
      });

    return () => {
      cancelled = true;
      stop();
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', resize);
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      reducedMotion.removeEventListener('change', handleReducedMotion);
      controller?.dispose();
    };
  }, [animate, canvasRef]);

  return ready;
}

export function readThemeColor(
  THREE: ThreeModule,
  variable: string,
  fallback: string
) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

import { useEffect, useRef } from 'react';
import type { MeshBasicMaterial } from 'three';
import {
  MOTION_INTENSITY,
  MOTION_VARIANTS,
  readMotionIntensity,
  REDUCED_MOTION_QUERY,
} from '../../motion/motion';
import { createSpatialRenderer, disposeSpatialScene, readThemeColor, useSpatialScene } from './threeScene';

const DESKTOP_PARTICLE_COUNT = 210;
const MOBILE_PARTICLE_COUNT = 95;

export function SpatialMotionLayer({ ambient = true }: { ambient?: boolean }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const spotlight = layer?.querySelector<HTMLElement>('.spatial-cursor-spotlight');
    if (!layer || !spotlight) return;

    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const cardTiltMax = readMotionIntensity('card-tilt');
    const magneticLimit = readMotionIntensity('magnetic-limit');
    const scope = layer.closest('.spatial-motion-enabled');
    const content = scope?.querySelector<HTMLElement>('main');
    if (!scope || !content) return;

    // Keep the foreground scene inside the actual content viewport, not behind its cards or over navigation.
    let boundsFrame = 0;
    const syncBounds = () => {
      boundsFrame = 0;
      const bounds = content.getBoundingClientRect();
      const left = Math.max(0, bounds.left);
      const top = Math.max(0, bounds.top);
      const right = Math.min(window.innerWidth, bounds.right);
      const bottom = Math.min(window.innerHeight, bounds.bottom);
      layer.style.setProperty('--spatial-content-left', `${left}px`);
      layer.style.setProperty('--spatial-content-top', `${top}px`);
      layer.style.setProperty('--spatial-content-width', `${Math.max(0, right - left)}px`);
      layer.style.setProperty('--spatial-content-height', `${Math.max(0, bottom - top)}px`);
    };
    const queueBounds = () => {
      if (!boundsFrame) boundsFrame = requestAnimationFrame(syncBounds);
    };
    if (ambient) syncBounds();
    const resizeObserver = !ambient || typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(queueBounds);
    resizeObserver?.observe(content);
    resizeObserver?.observe(scope);
    if (ambient) {
      window.addEventListener('resize', queueBounds, { passive: true });
      window.addEventListener('scroll', queueBounds, { passive: true, capture: true });
      scope.addEventListener('animationend', queueBounds);
    }
    let activeCard: HTMLElement | null = null;
    let activeButton: HTMLElement | null = null;

    const clearCard = () => {
      activeCard?.classList.remove('spatial-card-active');
      activeCard?.style.removeProperty('--spatial-pointer-x');
      activeCard?.style.removeProperty('--spatial-pointer-y');
      activeCard?.style.removeProperty('--spatial-rotate-x');
      activeCard?.style.removeProperty('--spatial-rotate-y');
      activeCard = null;
    };

    const clearButton = () => {
      activeButton?.style.removeProperty('--spatial-button-x');
      activeButton?.style.removeProperty('--spatial-button-y');
      activeButton = null;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !scope.contains(target) || event.pointerType !== 'mouse' || reducedMotion.matches || !finePointer.matches) {
        spotlight.classList.remove('spatial-cursor-spotlight-visible');
        clearCard();
        clearButton();
        return;
      }
      if (ambient) {
        const bounds = layer.getBoundingClientRect();
        spotlight.style.left = `${event.clientX - bounds.left}px`;
        spotlight.style.top = `${event.clientY - bounds.top}px`;
        spotlight.classList.toggle('spatial-cursor-spotlight-visible', content.contains(target));
      }

      const card = target.closest<HTMLElement>('[data-spatial-card], .dashboard-card, .surface-card, .lesson-resource-row');
      if (card !== activeCard) {
        clearCard();
        activeCard = card;
      }
      if (activeCard) {
        const cardBounds = activeCard.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - cardBounds.left) / Math.max(1, cardBounds.width)));
        const y = Math.max(0, Math.min(1, (event.clientY - cardBounds.top) / Math.max(1, cardBounds.height)));
        const rotateY = (x - 0.5) * cardTiltMax * 2;
        const rotateX = (0.5 - y) * cardTiltMax * 2;
        activeCard.style.setProperty('--spatial-pointer-x', `${x * 100}%`);
        activeCard.style.setProperty('--spatial-pointer-y', `${y * 100}%`);
        activeCard.style.setProperty('--spatial-rotate-x', `${rotateX.toFixed(2)}deg`);
        activeCard.style.setProperty('--spatial-rotate-y', `${rotateY.toFixed(2)}deg`);
        activeCard.classList.add('spatial-card-active');
      }

      const button = target.closest<HTMLElement>('.spatial-magnetic:not(:disabled):not([aria-disabled="true"]), [data-spatial-magnetic]:not(:disabled):not([aria-disabled="true"])');
      if (button !== activeButton) {
        clearButton();
        activeButton = button;
      }
      if (activeButton) {
        const buttonBounds = activeButton.getBoundingClientRect();
        const x = Math.max(-magneticLimit, Math.min(magneticLimit, (event.clientX - (buttonBounds.left + buttonBounds.width / 2)) * 0.12));
        const y = Math.max(-magneticLimit, Math.min(magneticLimit, (event.clientY - (buttonBounds.top + buttonBounds.height / 2)) * 0.14));
        activeButton.style.setProperty('--spatial-button-x', `${x.toFixed(1)}px`);
        activeButton.style.setProperty('--spatial-button-y', `${y.toFixed(1)}px`);
      }
    };

    const handlePointerOut = (event: PointerEvent) => {
      if (event.relatedTarget) return;
      spotlight.classList.remove('spatial-cursor-spotlight-visible');
      clearCard();
      clearButton();
    };

    const handleReducedMotion = () => {
      if (!reducedMotion.matches && finePointer.matches) return;
      spotlight.classList.remove('spatial-cursor-spotlight-visible');
      clearCard();
      clearButton();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerout', handlePointerOut);
    reducedMotion.addEventListener('change', handleReducedMotion);
    finePointer.addEventListener('change', handleReducedMotion);
    const clearPointer = () => {
      spotlight.classList.remove('spatial-cursor-spotlight-visible');
      clearCard();
      clearButton();
    };
    window.addEventListener('blur', clearPointer);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerout', handlePointerOut);
      reducedMotion.removeEventListener('change', handleReducedMotion);
      finePointer.removeEventListener('change', handleReducedMotion);
      window.removeEventListener('blur', clearPointer);
      window.removeEventListener('resize', queueBounds);
      window.removeEventListener('scroll', queueBounds, true);
      scope.removeEventListener('animationend', queueBounds);
      resizeObserver?.disconnect();
      if (boundsFrame) cancelAnimationFrame(boundsFrame);
      clearCard();
      clearButton();
    };
  }, [ambient]);

  const ready = useSpatialScene(canvasRef, (THREE, canvas) => {
    const renderer = createSpatialRenderer(THREE, canvas);
    if (!renderer) return null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 90);
    camera.position.z = 28;
    const field = new THREE.Group();
    scene.add(field);

    const particlePositions = new Float32Array(DESKTOP_PARTICLE_COUNT * 3);
    for (let index = 0; index < DESKTOP_PARTICLE_COUNT; index += 1) {
      particlePositions[index * 3] = (Math.random() - 0.5) * 40;
      particlePositions[index * 3 + 1] = (Math.random() - 0.5) * 24;
      particlePositions[index * 3 + 2] = -Math.random() * 22;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: 0x4f46e5,
      size: 0.19,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    field.add(particles);

    const wireMaterials: MeshBasicMaterial[] = [];
    const wireMeshes = [
      { geometry: new THREE.IcosahedronGeometry(2.1, 1), position: [-8, 3, -12] as const, size: 1 },
      { geometry: new THREE.OctahedronGeometry(1.7, 0), position: [8, -3, -15] as const, size: 1 },
      { geometry: new THREE.TorusKnotGeometry(1.1, 0.025, 72, 5), position: [0, 0, -18] as const, size: 1 },
    ].map(({ geometry, position, size }, index) => {
      const material = new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        wireframe: true,
        transparent: true,
        opacity: index === 1 ? 0.25 : 0.30,
        depthWrite: false,
      });
      wireMaterials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(position[0], position[1], position[2]);
      mesh.scale.setScalar(size);
      field.add(mesh);
      return mesh;
    });
    const wireBaseY = wireMeshes.map((mesh) => mesh.position.y);

    const mobileQuery = window.matchMedia('(max-width: 767px)');
    let targetX = 0;
    let targetY = 0;

    const updateTheme = () => {
      particleMaterial.color.copy(readThemeColor(THREE, '--app-primary', '#4f46e5'));
      wireMaterials[0].color.copy(readThemeColor(THREE, '--app-gradient-lavender', '#a78bfa'));
      wireMaterials[1].color.copy(readThemeColor(THREE, '--app-gradient-blue', '#60a5fa'));
      wireMaterials[2].color.copy(readThemeColor(THREE, '--app-primary', '#4f46e5'));
    };

    const resize = (width: number, height: number) => {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      particleGeometry.setDrawRange(0, mobileQuery.matches ? MOBILE_PARTICLE_COUNT : DESKTOP_PARTICLE_COUNT);
    };

    const handleBreakpoint = () => {
      const bounds = canvas.getBoundingClientRect();
      resize(Math.max(1, bounds.width), Math.max(1, bounds.height));
    };
    mobileQuery.addEventListener('change', handleBreakpoint);

    return {
      resize,
      pointerMove(x, y) {
        targetX = x;
        targetY = y;
      },
      themeChanged: updateTheme,
      render(time) {
        const seconds = time * 0.001;
        field.rotation.y += ((targetX * MOTION_INTENSITY.scene.ambientParallaxX + Math.sin(seconds * 0.08) * MOTION_INTENSITY.scene.ambientDriftX) - field.rotation.y) * 0.025;
        field.rotation.x += ((-targetY * MOTION_INTENSITY.scene.ambientParallaxY + Math.cos(seconds * 0.07) * MOTION_INTENSITY.scene.ambientDriftY) - field.rotation.x) * 0.025;
        particles.rotation.y = seconds * MOTION_INTENSITY.scene.ambientParticleRotation;
        wireMeshes.forEach((mesh, index) => {
          mesh.rotation.x += MOTION_INTENSITY.scene.ambientWireRotationX + index * 0.00015;
          mesh.rotation.y -= MOTION_INTENSITY.scene.ambientWireRotationY + index * 0.00012;
          mesh.position.y = wireBaseY[index] + Math.sin(seconds * MOTION_INTENSITY.scene.ambientWireFloatSpeed + index * 2) * MOTION_INTENSITY.scene.ambientWireFloat;
        });
        renderer.render(scene, camera);
      },
      dispose() {
        mobileQuery.removeEventListener('change', handleBreakpoint);
        disposeSpatialScene(THREE, scene, renderer);
      },
    };
  });

  return (
    <div ref={layerRef} className={`spatial-motion-layer ${MOTION_VARIANTS.ambient}`} aria-hidden="true">
      <div className={`spatial-ambient-fallback${ready ? ' spatial-ambient-fallback-ready' : ''}`} />
      {!ready && <div className="spatial-fallback-field"><span /><span /></div>}
      <canvas ref={canvasRef} className="spatial-ambient-canvas" />
      <div className="spatial-cursor-spotlight" />
    </div>
  );
}

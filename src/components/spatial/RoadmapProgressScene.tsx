import { useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import { createSpatialRenderer, disposeSpatialScene, readThemeColor, useSpatialScene } from './threeScene';

interface RoadmapProgressSceneProps {
  progress: number;
  completed: number;
  total: number;
}

export function RoadmapProgressScene({
  progress,
  completed,
  total,
}: RoadmapProgressSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const values = useRef({ progress: 0, completed, total });
  values.current.completed = completed;
  values.current.total = total;

  useEffect(() => {
    const target = Math.max(0, Math.min(100, progress));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      values.current.progress = target;
      return;
    }

    const start = values.current.progress;
    const startTime = performance.now();
    let frameId = 0;
    const update = (time: number) => {
      const progressRatio = Math.min(1, (time - startTime) / 560);
      const easedProgress = 1 - (1 - progressRatio) ** 3;
      values.current.progress = start + (target - start) * easedProgress;
      if (progressRatio < 1) frameId = requestAnimationFrame(update);
    };
    frameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameId);
  }, [completed, progress, total]);

  const ready = useSpatialScene(canvasRef, (THREE, canvas) => {
    const renderer = createSpatialRenderer(THREE, canvas);
    if (!renderer) return null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 12);
    camera.position.z = 3.6;
    scene.add(new THREE.AmbientLight(0xffffff, 1.25));

    const group = new THREE.Group();
    scene.add(group);
    const milestoneOrbit = new THREE.Group();
    group.add(milestoneOrbit);
    const coreMaterial = new THREE.MeshStandardMaterial({
      color: 0x4f46e5,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.34,
      metalness: 0.28,
      roughness: 0.28,
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), coreMaterial);
    group.add(core);

    const trackMaterial = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.44,
    });
    const track = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.035, 8, 48), trackMaterial);
    track.rotation.x = 0.22;
    group.add(track);

    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.13, 8, 48), glowMaterial);
    glowRing.rotation.x = 0.22;
    glowRing.position.z = -0.035;
    group.add(glowRing);

    const progressMaterial = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.98,
    });
    let progressArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.055, 8, 48, 0.01),
      progressMaterial
    );
    progressArc.rotation.set(0.22, 0, -Math.PI / 2);
    group.add(progressArc);

    const nodes = Array.from({ length: 6 }, (_, index) => {
      const angle = (index / 6) * Math.PI * 2;
      const material = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x64748b,
        emissiveIntensity: 0.12,
        metalness: 0.15,
        roughness: 0.3,
      });
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 12), material);
      node.position.set(Math.cos(angle) * 0.82, Math.sin(angle) * 0.82, 0.05);
      milestoneOrbit.add(node);
      return { node, material };
    });

    const primaryColor = new THREE.Color();
    const mutedColor = new THREE.Color();
    let lastRatio = -1;
    const updateTheme = () => {
      const primary = readThemeColor(THREE, '--app-primary', '#4f46e5');
      const muted = readThemeColor(THREE, '--app-muted', '#64748b');
      primaryColor.copy(primary);
      mutedColor.copy(muted);
      coreMaterial.color.copy(primary);
      coreMaterial.emissive.copy(primary);
      progressMaterial.color.copy(primary);
      glowMaterial.color.copy(primary);
      nodes.forEach(({ material }) => {
        material.emissive.copy(primary);
      });
      trackMaterial.color.copy(muted);
    };

    return {
      resize(width, height) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      },
      pointerMove(x, y) {
        group.rotation.y = x * 0.18;
        group.rotation.x = -y * 0.13;
      },
      themeChanged: updateTheme,
      render(time, reducedMotion) {
        const snapshot = values.current;
        const ratio = Math.max(0, Math.min(1, snapshot.progress / 100));
        if (Math.abs(ratio - lastRatio) > 0.005) {
          const previousGeometry = progressArc.geometry;
          progressArc.geometry = new THREE.TorusGeometry(
            0.82,
            0.055,
            8,
            Math.max(12, Math.ceil(ratio * 72)),
            Math.max(0.01, ratio * Math.PI * 2)
          );
          previousGeometry.dispose();
          lastRatio = ratio;
        }

        const milestoneRatio = snapshot.total > 0
          ? Math.max(0, Math.min(1, snapshot.completed / snapshot.total))
          : ratio;
        const completedNodes = Math.round(milestoneRatio * nodes.length);
        nodes.forEach(({ node, material }, index) => {
          const isComplete = index < completedNodes;
          const scale = isComplete ? 1 : 0.82;
          node.scale.setScalar(scale);
          material.color.copy(isComplete ? primaryColor : mutedColor);
          material.emissiveIntensity = isComplete ? 0.5 : 0.08;
        });

        if (!reducedMotion) {
          const seconds = time * 0.001;
          core.rotation.y = seconds * 0.22;
          core.rotation.x = Math.sin(seconds * 0.32) * 0.09;
          progressArc.rotation.z = -Math.PI / 2 + seconds * 0.07;
          milestoneOrbit.rotation.z = seconds * 0.1;
          group.position.y = Math.sin(seconds * 0.7) * 0.025;
        }
        renderer.render(scene, camera);
      },
      dispose() {
        disposeSpatialScene(THREE, scene, renderer);
      },
    };
  });

  const safeProgress = Math.max(0, Math.min(100, progress));
  const circumference = 2 * Math.PI * 18;
  const dashOffset = circumference * (1 - safeProgress / 100);

  return (
    <span
      className={`spatial-progress-visual${ready ? ' spatial-progress-visual-ready' : ''}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="spatial-progress-canvas" />
      <svg className="spatial-progress-fallback" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="3" />
        <circle
          cx="24"
          cy="24"
          r="18"
          fill="none"
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          strokeWidth="3"
          transform="rotate(-90 24 24)"
        />
        <Zap x="17" y="17" width="14" height="14" fill="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

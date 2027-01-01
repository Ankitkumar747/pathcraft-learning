import { useRef } from 'react';
import { Bot } from 'lucide-react';
import { MOTION_INTENSITY } from '../../motion/motion';
import { createSpatialRenderer, disposeSpatialScene, readThemeColor, useSpatialScene } from './threeScene';

export function TutorAvatar3D({
  size = 40,
  animate = true,
  className = '',
}: {
  size?: number;
  animate?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ready = useSpatialScene(canvasRef, (THREE, canvas) => {
    const renderer = createSpatialRenderer(THREE, canvas);
    if (!renderer) return null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 12);
    camera.position.z = 3.2;
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));

    const keyLight = new THREE.PointLight(0x818cf8, 1.9, 8);
    keyLight.position.set(1.7, 1.8, 3);
    scene.add(keyLight);

    const head = new THREE.Group();
    scene.add(head);
    const faceMaterial = new THREE.MeshStandardMaterial({
      color: 0x4f46e5,
      emissive: 0x312e81,
      emissiveIntensity: 0.36,
      metalness: 0.24,
      roughness: 0.24,
    });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.82, 24, 20), faceMaterial);
    head.add(face);

    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xe0e7ff });
    const eyeGeometry = new THREE.SphereGeometry(0.09, 12, 12);
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.25, 0.08, 0.76);
    rightEye.position.set(0.25, 0.08, 0.76);
    head.add(leftEye, rightEye);

    const haloMaterial = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.68,
    });
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.04, 8, 40),
      haloMaterial
    );
    halo.rotation.x = Math.PI * 0.38;
    head.add(halo);

    let pointerX = 0;
    let pointerY = 0;
    const updateTheme = () => {
      const primary = readThemeColor(THREE, '--app-primary', '#4f46e5');
      faceMaterial.color.copy(primary);
      faceMaterial.emissive.copy(primary).multiplyScalar(0.42);
      haloMaterial.color.copy(primary);
      keyLight.color.copy(primary);
    };

    return {
      resize(width, height) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      },
      pointerMove(x, y) {
        pointerX = x;
        pointerY = y;
      },
      themeChanged: updateTheme,
      render(time, reducedMotion) {
        if (reducedMotion) {
          head.rotation.set(0, 0, 0);
          head.position.y = 0;
        } else {
          const seconds = time * 0.001;
          head.rotation.y += (pointerX * MOTION_INTENSITY.scene.tutorPointerYaw - head.rotation.y) * 0.08;
          head.rotation.x += (-pointerY * MOTION_INTENSITY.scene.tutorPointerPitch - head.rotation.x) * 0.08;
          head.position.y = Math.sin(seconds * MOTION_INTENSITY.scene.tutorFloatSpeed) * MOTION_INTENSITY.scene.tutorFloat;
          halo.rotation.z = seconds * MOTION_INTENSITY.scene.tutorHaloRotation;
        }
        renderer.render(scene, camera);
      },
      dispose() {
        disposeSpatialScene(THREE, scene, renderer);
      },
    };
  }, animate);

  return (
    <span
      className={`spatial-tutor-avatar${ready ? ' spatial-tutor-avatar-ready' : ''}${animate ? ' spatial-tutor-avatar-animated' : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="spatial-tutor-avatar-canvas" />
      <span className="spatial-tutor-avatar-fallback">
        <Bot className="h-[55%] w-[55%]" aria-hidden="true" />
      </span>
    </span>
  );
}

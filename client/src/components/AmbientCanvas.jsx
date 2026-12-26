import { useEffect, useRef } from 'react';
import { BufferGeometry, BufferAttribute, PerspectiveCamera, PointsMaterial, Points, Scene, WebGLRenderer } from 'three';

const palette = [
  [0.95, 0.55, 0.65], [0.88, 0.22, 0.34], [0.98, 0.80, 0.87], [1.00, 0.94, 0.96],
  [0.85, 0.38, 0.50], [0.96, 0.70, 0.78], [0.72, 0.16, 0.28], [1.00, 0.97, 0.98],
];

function createPoints(count, ranges, colorAt, size, opacity) {
  const geometry = new BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * ranges[0];
    positions[i * 3 + 1] = (Math.random() - 0.5) * ranges[1];
    positions[i * 3 + 2] = (Math.random() - 0.5) * ranges[2] + (ranges[3] ?? 0);
    const color = colorAt();
    colors[i * 3] = color[0];
    colors[i * 3 + 1] = color[1];
    colors[i * 3 + 2] = color[2];
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const material = new PointsMaterial({ size, vertexColors: true, transparent: true, opacity });
  return { points: new Points(geometry, material), material, geometry };
}

export default function AmbientCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return undefined;
    }

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xfff8f9, 1);

    const scene = new Scene();
    const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.z = 8;

    const fine = createPoints(1600, [28, 18, 12], () => palette[Math.floor(Math.random() * palette.length)], 0.045, 0.55);
    const bloom = createPoints(150, [26, 16, 8, -2], () => {
      const t = Math.random();
      return [0.94 + t * 0.04, 0.72 + t * 0.22, 0.77 + t * 0.18];
    }, 0.3, 0.16);
    const petals = createPoints(80, [24, 15, 6, -3], () => [
      0.88 + Math.random() * 0.10,
      0.28 + Math.random() * 0.25,
      0.40 + Math.random() * 0.25,
    ], 0.12, 0.28);
    scene.add(fine.points, bloom.points, petals.points);

    let mouseX = 0;
    let mouseY = 0;
    let time = 0;
    let frameId;
    const onPointerMove = (event) => {
      mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      time += 0.003;
      fine.points.rotation.z = Math.sin(time * 0.35) * 0.04;
      fine.points.rotation.x = Math.sin(time * 0.25) * 0.02 + mouseY * 0.035;
      fine.points.rotation.y = Math.cos(time * 0.18) * 0.03 + mouseX * 0.035;
      bloom.points.rotation.z = time * 0.012;
      bloom.points.position.x = mouseX * 0.12;
      bloom.points.position.y = -mouseY * 0.08;
      petals.points.rotation.y = -time * 0.008;
      petals.points.rotation.x = Math.sin(time * 0.2) * 0.015;
      fine.material.opacity = 0.45 + Math.sin(time * 1.1) * 0.10;
      petals.material.opacity = 0.22 + Math.sin(time * 0.8 + 1) * 0.07;
      renderer.render(scene, camera);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      for (const layer of [fine, bloom, petals]) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
      renderer.dispose();
    };
  }, []);

  return <canvas id="bgCanvas" ref={canvasRef} aria-hidden="true" />;
}


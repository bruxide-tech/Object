import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Results } from '@mediapipe/hands';

interface VisualizerProps {
  handResults: Results | null;
}

const PARTICLE_COUNT = 5000;

export default function Visualizer({ handResults }: VisualizerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    particles: THREE.Points;
    geometry: THREE.BufferGeometry;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    velocities: Float32Array;
    colors: Float32Array;
    sizes: Float32Array;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);

    // Particle Setup
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const velocities = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 5;

      velocities[i * 3] = 0;
      velocities[i * 3 + 1] = 0;
      velocities[i * 3 + 2] = 0;

      colors[i * 3] = 0.8 + Math.random() * 0.2; // R
      colors[i * 3 + 1] = 0.1 + Math.random() * 0.1; // G
      colors[i * 3 + 2] = 0.1 + Math.random() * 0.1; // B

      sizes[i] = Math.random() * 2 + 1;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const vertexShader = `
      attribute float size;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * (300.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `;

    const fragmentShader = `
      varying vec3 vColor;
      void main() {
        float r = distance(gl_PointCoord, vec2(0.5));
        if (r > 0.5) discard;
        
        // Organic falloff for liquid look
        float alpha = pow(1.0 - smoothstep(0.0, 0.5, r), 2.5);
        
        // Inner glow / core
        float core = 1.0 - smoothstep(0.0, 0.15, r);
        vec3 color = mix(vColor, vec3(1.0, 0.8, 0.8), core * 0.5);
        
        gl_FragColor = vec4(color, alpha * 0.9);
      }
    `;

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    // Background Glow
    const bgGeometry = new THREE.SphereGeometry(15, 32, 32);
    const bgMaterial = new THREE.MeshBasicMaterial({
      color: 0x220000,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.1,
    });
    const bg = new THREE.Mesh(bgGeometry, bgMaterial);
    scene.add(bg);

    sceneRef.current = {
      scene,
      camera,
      renderer,
      particles,
      geometry,
      material,
      positions,
      velocities,
      colors,
      sizes,
    };

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const animate = () => {
      if (!sceneRef.current) return;
      const { positions, velocities, geometry, camera } = sceneRef.current;

      const targets: { pos: THREE.Vector3; type: 'attract' | 'repel' | 'pinch' }[] = [];
      
      if (handResults?.multiHandLandmarks) {
        for (const landmarks of handResults.multiHandLandmarks) {
          // Detect Pinch (Thumb tip 4 and Index tip 8)
          const thumbTip = landmarks[4];
          const indexTip = landmarks[8];
          const pinchDist = Math.sqrt(
            Math.pow(thumbTip.x - indexTip.x, 2) + 
            Math.pow(thumbTip.y - indexTip.y, 2)
          );
          const isPinching = pinchDist < 0.05;

          // Detect Open Palm (Distance between palm 0 and middle tip 12)
          const palmBase = landmarks[0];
          const middleTip = landmarks[12];
          const palmDist = Math.sqrt(
            Math.pow(palmBase.x - middleTip.x, 2) + 
            Math.pow(palmBase.y - middleTip.y, 2)
          );
          const isOpenPalm = palmDist > 0.35;

          if (isPinching) {
            const x = (thumbTip.x - 0.5) * -10;
            const y = (thumbTip.y - 0.5) * -10;
            targets.push({ pos: new THREE.Vector3(x, y, 0), type: 'pinch' });
          } else if (isOpenPalm) {
            const x = (palmBase.x - 0.5) * -10;
            const y = (palmBase.y - 0.5) * -10;
            targets.push({ pos: new THREE.Vector3(x, y, 0), type: 'repel' });
          } else {
            // Default: fingertips attract
            [4, 8, 12, 16, 20].forEach(idx => {
              const landmark = landmarks[idx];
              const x = (landmark.x - 0.5) * -10;
              const y = (landmark.y - 0.5) * -10;
              targets.push({ pos: new THREE.Vector3(x, y, 0), type: 'attract' });
            });
          }
        }
      }

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        const pos = new THREE.Vector3(positions[idx], positions[idx + 1], positions[idx + 2]);
        
        let force = new THREE.Vector3(0, 0, 0);

        if (targets.length > 0) {
          targets.forEach(target => {
            const dist = pos.distanceTo(target.pos);
            if (target.type === 'pinch') {
              if (dist < 5) {
                const pull = target.pos.clone().sub(pos).normalize().multiplyScalar(0.2 / (dist + 0.1));
                force.add(pull);
              }
            } else if (target.type === 'repel') {
              if (dist < 4) {
                const push = pos.clone().sub(target.pos).normalize().multiplyScalar(0.1 / (dist + 0.5));
                force.add(push);
              }
            } else {
              if (dist < 3) {
                const pull = target.pos.clone().sub(pos).normalize().multiplyScalar(0.05 / (dist + 0.1));
                force.add(pull);
              }
            }
          });
        } else {
          // Gentle swirling motion when no hands
          const time = Date.now() * 0.001;
          force.x = Math.sin(time + pos.y) * 0.001;
          force.y = Math.cos(time + pos.x) * 0.001;
          
          const center = new THREE.Vector3(0, 0, 0);
          const pull = center.sub(pos).normalize().multiplyScalar(0.002);
          force.add(pull);
        }

        // Viscosity / Friction
        velocities[idx] = (velocities[idx] + force.x) * 0.92;
        velocities[idx + 1] = (velocities[idx + 1] + force.y) * 0.92;
        velocities[idx + 2] = (velocities[idx + 2] + force.z) * 0.92;

        positions[idx] += velocities[idx];
        positions[idx + 1] += velocities[idx + 1];
        positions[idx + 2] += velocities[idx + 2];

        // Bounds check with soft bounce
        const limitX = 8;
        const limitY = 6;
        if (Math.abs(positions[idx]) > limitX) {
          positions[idx] = Math.sign(positions[idx]) * limitX;
          velocities[idx] *= -0.5;
        }
        if (Math.abs(positions[idx + 1]) > limitY) {
          positions[idx + 1] = Math.sign(positions[idx + 1]) * limitY;
          velocities[idx + 1] *= -0.5;
        }
      }

      geometry.attributes.position.needsUpdate = true;
      sceneRef.current.renderer.render(sceneRef.current.scene, camera);
      requestAnimationFrame(animate);
    };

    const frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [handResults]);

  return <div ref={containerRef} className="fixed inset-0 bg-black" />;
}

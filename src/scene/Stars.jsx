import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { starFragment, starVertex } from "./shaders.js";

// Small repeatable random generator, so the sky looks the same on every visit
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function Stars({ count, width, height, z = 0 }) {
  const points = useRef();
  const pixelRatio = useThree((state) => state.viewport.dpr);

  const { positions, stars } = useMemo(() => {
    const random = seeded(4242);
    const positions = new Float32Array(count * 3);
    const stars = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i += 3) {
      const bright = Math.pow(random(), 5); // a few bright stars, many faint ones
      positions[i] = (random() - 0.5) * width;
      positions[i + 1] = (random() - 0.5) * height;
      positions[i + 2] = z;
      stars[i] = 1.3 + bright * 2.4;
      stars[i + 1] = 0.22 + random() * 0.3 + bright * 0.5;
      stars[i + 2] = random();
    }
    return { positions, stars };
  }, [count, width, height, z]);

  const material = useMemo(
    () => ({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    [],
  );

  useFrame((state, delta) => {
    const { uniforms } = points.current.material;
    uniforms.uTime.value += delta;
    uniforms.uPixelRatio.value = pixelRatio;
  });

  return (
    <points ref={points} renderOrder={-8} frustumCulled={false}>
      <bufferGeometry key={`${count}-${width}-${height}`}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aStar" args={[stars, 3]} />
      </bufferGeometry>
      <shaderMaterial args={[material]} />
    </points>
  );
}

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  atmosphereFragment,
  planetFragment,
  planetVertex,
  ringFragment,
  ringVertex,
} from "./shaders.js";

// A lit, spinning planet with a radius of 1 (scale the parent to size it).
//   light       THREE.Vector3 the sunlight comes from; shared, so moving it works
//   spinRef     ref holding { speed } in radians per second
//   atmosphere  adds a soft halo outside the planet's edge (detail view only)
export function PlanetBody({ planet, map, noise, light, spinRef, detail = 48, atmosphere = false }) {
  const root = useRef();
  const ball = useRef();
  const hasShadowRings = planet.ring === "saturn";

  const parts = useMemo(() => {
    const shared = {
      uLight: { value: light },
      uGlow: { value: new THREE.Color().setStyle(planet.glow, THREE.LinearSRGBColorSpace) },
      uCentre: { value: new THREE.Vector3() },
      uRadius: { value: 1 },
    };
    return {
      surface: {
        vertexShader: planetVertex,
        fragmentShader: planetFragment,
        uniforms: {
          ...shared,
          uMap: { value: map },
          uRingAxis: { value: new THREE.Vector3(0, 1, 0) },
          uGain: { value: planet.gain ?? 1 },
          uRingShadow: { value: hasShadowRings ? 1 : 0 },
        },
      },
      halo: {
        vertexShader: planetVertex,
        fragmentShader: atmosphereFragment,
        uniforms: shared,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      },
      ring: {
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: {
          ...shared,
          uNoise: { value: noise },
          uThin: { value: planet.ring === "uranus" ? 1 : 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
      },
    };
  }, [planet, map, noise, light, hasShadowRings]);

  useFrame((_, delta) => {
    if (!ball.current) return;
    ball.current.rotation.y += Math.min(delta, 0.1) * spinRef.current.speed;

    const { uCentre, uRadius, uRingAxis } = ball.current.material.uniforms;
    const m = root.current.matrixWorld;
    uCentre.value.setFromMatrixPosition(m);
    uRadius.value = uRingAxis.value.setFromMatrixColumn(m, 1).length();
    uRingAxis.value.normalize();
  });

  return (
    <group ref={root} rotation={planet.tilt}>
      <mesh ref={ball} rotation-y={planet.face ?? 0}>
        <sphereGeometry args={[1, detail, detail / 2]} />
        <shaderMaterial args={[parts.surface]} />
      </mesh>
      {atmosphere && (
        <mesh scale={1.045}>
          <sphereGeometry args={[1, detail, detail / 2]} />
          <shaderMaterial args={[parts.halo]} />
        </mesh>
      )}
      {planet.ring && (
        <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
          <ringGeometry args={[1.2, 2.3, detail * 2, 1]} />
          <shaderMaterial args={[parts.ring]} />
        </mesh>
      )}
    </group>
  );
}

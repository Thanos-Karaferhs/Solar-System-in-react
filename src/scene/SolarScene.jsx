import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PLANETS, smallTexture } from "../data/solarSystem.js";
import { computeLayout, orbitPoint, turnToAngle } from "./layout.js";
import { PlanetBody } from "./PlanetBody.jsx";
import { Stars } from "./Stars.jsx";
import { useNoise } from "./useNoise.js";
import {
  cometFragment,
  flatVertex,
  orbitFragment,
  orbitVertex,
  skyFragment,
  sunFragment,
} from "./shaders.js";

const MAPS = PLANETS.map((p) => smallTexture(p.name));
const DEPTH = 1300; // how far in front of / behind the sun the orbits reach
const LIFT = 220; // planets sit this far in front of their own orbit line

function Sky({ layout, noise }) {
  const mesh = useRef();
  const material = useMemo(
    () => ({
      vertexShader: flatVertex,
      fragmentShader: skyFragment,
      uniforms: {
        uSize: { value: new THREE.Vector2(layout.width, layout.height) },
        uSun: { value: new THREE.Vector2(layout.sun.x, layout.sun.y) },
        uSunRadius: { value: layout.sunRadius },
        uTall: { value: layout.tall ? 1 : 0 },
        uTime: { value: 0 },
        uNoise: { value: noise },
      },
      depthTest: false,
      depthWrite: false,
    }),
    [layout, noise],
  );
  useFrame((state) => {
    mesh.current.material.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <mesh ref={mesh} renderOrder={-10} scale={[layout.width, layout.height, 1]}>
      <planeGeometry />
      <shaderMaterial args={[material]} />
    </mesh>
  );
}

function Nebula({ layout, map }) {
  const { width, height, tall } = layout;
  const size = tall ? width * 0.95 : Math.min(width * 0.5, height * 0.85);
  const x = tall ? width * 0.24 : width * 0.2;
  const y = tall ? -height * 0.2 : -height * 0.27;
  return (
    <mesh renderOrder={-9} position={[x, y, 0]} scale={[size, size * 0.8125, 1]}>
      <planeGeometry />
      <meshBasicMaterial
        map={map}
        transparent
        opacity={tall ? 0.42 : 0.72}
        blending={THREE.AdditiveBlending}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

function Sun({ layout, noise }) {
  const mesh = useRef();
  const material = useMemo(
    () => ({
      vertexShader: flatVertex,
      fragmentShader: sunFragment,
      uniforms: {
        uTime: { value: 0 },
        uSunRadius: { value: layout.sunRadius },
        uNoise: { value: noise },
      },
      transparent: true,
    }),
    [layout, noise],
  );
  useFrame((state) => {
    mesh.current.material.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <mesh
      ref={mesh}
      position={[layout.sun.x, layout.sun.y, 0]}
      scale={layout.sunRadius * 2}
    >
      <planeGeometry />
      <shaderMaterial args={[material]} />
    </mesh>
  );
}

// An orbit drawn as a ribbon: thick and bright where it swings towards the
// viewer, thin and faint where it runs off into the distance.
function Orbit({ layout, orbit, index, active }) {
  const mesh = useRef();
  const { positions, lines, triangles } = useMemo(() => {
    const steps = 220;
    const positions = new Float32Array((steps + 1) * 6);
    const lines = new Float32Array((steps + 1) * 6);
    const triangles = [];
    const widest =
      Math.min(Math.max(layout.width * 0.0052, 3), 8) * (0.65 + index * 0.05);
    const a = {};
    const b = {};
    const here = {};
    for (let i = 0; i <= steps; i++) {
      const e = -Math.PI + (i / steps) * Math.PI * 2;
      orbitPoint(layout, orbit, e, here);
      orbitPoint(layout, orbit, e - 0.004, a);
      orbitPoint(layout, orbit, e + 0.004, b);
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / length;
      const ny = (b.x - a.x) / length;
      const closeness = Math.exp(-(((e + 0.5) / 1.15) ** 2));
      const half = (0.9 + (widest - 0.9) * closeness) / 2 + 0.75;
      const alpha = 0.1 + 0.46 * closeness;
      const z = here.near * DEPTH;
      const at = i * 6;
      positions.set([here.x - nx * half, here.y - ny * half, z], at);
      positions.set([here.x + nx * half, here.y + ny * half, z], at + 3);
      lines.set([-1, half, alpha, 1, half, alpha], at);
      if (i < steps) {
        const v = i * 2;
        triangles.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    return { positions, lines, triangles: new Uint16Array(triangles) };
  }, [layout, orbit, index]);

  const material = useMemo(
    () => ({
      vertexShader: orbitVertex,
      fragmentShader: orbitFragment,
      uniforms: { uActive: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    [],
  );

  useFrame((_, delta) => {
    const { uActive } = mesh.current.material.uniforms;
    uActive.value = THREE.MathUtils.damp(uActive.value, active ? 1 : 0, 8, delta);
  });

  return (
    <mesh ref={mesh} renderOrder={1} frustumCulled={false}>
      <bufferGeometry key={`${layout.width}x${layout.height}x${layout.jupiter}`}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aLine" args={[lines, 3]} />
        <bufferAttribute attach="index" args={[triangles, 1]} />
      </bufferGeometry>
      <shaderMaterial args={[material]} />
    </mesh>
  );
}

// Drifts towards the sun with its tail pointing away from it, then starts again
function Comet({ layout, noise }) {
  const mesh = useRef();
  const { width, height, tall } = layout;
  const path = tall
    ? { from: [0.7, -0.3], to: [-0.7, -0.12], size: width * 0.4 }
    : { from: [0.12, -0.2], to: [-0.5, -0.36], size: width * 0.2 };
  const dx = (path.to[0] - path.from[0]) * width;
  const dy = (path.to[1] - path.from[1]) * height;

  const material = useMemo(
    () => ({
      vertexShader: flatVertex,
      fragmentShader: cometFragment,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uNoise: { value: noise },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    [noise],
  );

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    mesh.current.position.z = -DEPTH; // behind every planet
    const t = (time / 70 + 0.45) % 1;
    mesh.current.position.x = path.from[0] * width + dx * t;
    mesh.current.position.y = path.from[1] * height + dy * t;
    const { uOpacity, uTime } = mesh.current.material.uniforms;
    uOpacity.value = Math.min(1, t * 8, (1 - t) * 8) * 0.9;
    uTime.value = time;
  });

  return (
    <mesh
      ref={mesh}
      renderOrder={2}
      rotation-z={Math.atan2(-dy, -dx)}
      scale={[path.size, path.size * 0.3, 1]}
    >
      <planeGeometry />
      <shaderMaterial args={[material]} />
    </mesh>
  );
}

function System({
  clockRef,
  running,
  daysPerSecond,
  active,
  bottomInset,
  targetsRef,
  markerRef,
  onReady,
}) {
  const size = useThree((state) => state.size);
  const maps = useLoader(THREE.TextureLoader, MAPS);
  const noise = useNoise();
  const nebula = useLoader(THREE.TextureLoader, "/assets/space/nebula.webp");

  const layout = useMemo(
    () => computeLayout(size.width, size.height, bottomInset),
    [size.width, size.height, bottomInset],
  );
  const [lights] = useState(() => PLANETS.map(() => new THREE.Vector3()));
  const spinRef = useRef({ speed: 0.25 });
  const bodies = useRef([]);

  useEffect(() => onReady(), [onReady]);

  useFrame((_, delta) => {
    const step = running ? Math.min(delta, 0.1) * daysPerSecond : 0;
    PLANETS.forEach((planet, i) => {
      clockRef.current[i] = (clockRef.current[i] + step / planet.period) % 1;
      const target = targetsRef.current[i];
      orbitPoint(layout, layout.orbits[i], turnToAngle(clockRef.current[i]), target);

      const radius = layout.orbits[i].radius * (1 + target.near * 0.16);
      const body = bodies.current[i];
      body.position.set(target.x, target.y, target.near * DEPTH + LIFT);
      body.scale.setScalar(radius);

      // Light comes from the sun's direction, but always a little from the
      // front too, so every planet shows a good-sized lit side.
      const toSunX = layout.sun.x - target.x;
      const toSunY = layout.sun.y - target.y;
      const away = Math.hypot(toSunX, toSunY);
      lights[i]
        .set((toSunX / away) * 0.78, (toSunY / away) * 0.78, 0.62)
        .multiplyScalar(1e5)
        .add(body.position);

      // the same spot in CSS pixels from the top left, for taps and the label
      const behindSun =
        target.near < 0 &&
        Math.hypot(target.x - layout.sun.x, target.y - layout.sun.y) < layout.sunRadius;
      target.left = target.x + size.width / 2;
      target.top = size.height / 2 - target.y;
      target.radius = radius;
      target.visible =
        !behindSun &&
        target.left > 0 &&
        target.left < size.width &&
        target.top > 0 &&
        target.top < size.height;
    });

    const label = markerRef.current;
    if (!label) return;
    const target = targetsRef.current[active];
    const show = Boolean(target?.visible);
    label.style.opacity = show ? 1 : 0;
    if (show) {
      label.style.setProperty("--r", `${target.radius}px`);
      label.style.transform = `translate(${target.left}px, ${target.top}px)`;
    }
  });

  return (
    <>
      <Sky layout={layout} noise={noise} />
      <Nebula layout={layout} map={nebula} />
      <Stars
        count={layout.tall ? 220 : 460}
        width={size.width}
        height={size.height}
        z={-DEPTH}
      />
      <Sun layout={layout} noise={noise} />
      {PLANETS.map((planet, i) => (
        <Orbit
          key={planet.name}
          layout={layout}
          orbit={layout.orbits[i]}
          index={i}
          active={active === i}
        />
      ))}
      {PLANETS.map((planet, i) => (
        <group key={planet.name} ref={(group) => void (bodies.current[i] = group)}>
          <PlanetBody
            planet={planet}
            map={maps[i]}
            noise={noise}
            light={lights[i]}
            spinRef={spinRef}
          />
        </group>
      ))}
      <Comet layout={layout} noise={noise} />
    </>
  );
}

export default function SolarScene(props) {
  return (
    <Canvas
      orthographic
      flat
      dpr={[1, 2]}
      camera={{ position: [0, 0, 2000], near: 1, far: 4000, zoom: 1 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Suspense fallback={null}>
        <System {...props} />
      </Suspense>
    </Canvas>
  );
}

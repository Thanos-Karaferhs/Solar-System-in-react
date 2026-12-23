import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import PLANET_DATA from "./data/planets.json";
import { PLANETS, smallTexture } from "./data/solarSystem.js";
import { PlanetBody } from "./scene/PlanetBody.jsx";
import { Stars } from "./scene/Stars.jsx";
import { useNoise } from "./scene/useNoise.js";
import { ArrowIcon } from "./Icons.jsx";

const IDLE_SPIN = 0.12; // radians per second
const FIELD_OF_VIEW = 35;
// Text goes below the planet. Keep in step with the same query in App.css.
const STACKED = "(max-width: 860px) and (orientation: portrait)";

// Shows the light texture straight away, then swaps in the sharp one
function useSharpTexture(planetName, sharpPath) {
  const small = useLoader(THREE.TextureLoader, smallTexture(planetName));
  const [sharp, setSharp] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let loaded = null;
    new THREE.TextureLoader().load(sharpPath, (texture) => {
      loaded = texture;
      if (cancelled) return texture.dispose();
      texture.anisotropy = 8;
      setSharp({ path: sharpPath, texture });
    });
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [sharpPath]);

  return sharp?.path === sharpPath ? sharp.texture : small;
}

function Planet({ planet, sharpPath, spinRef }) {
  const map = useSharpTexture(planet.name, sharpPath);
  const noise = useNoise();
  const { width, height } = useThree((state) => state.size);
  const light = useMemo(() => new THREE.Vector3(-8, 4, 10), []);
  const group = useRef();

  // Fit the planet (and any rings) into the free part of the screen: all of it
  // on phones, the left-hand side when the text sits beside it.
  const wide = !window.matchMedia(STACKED).matches;
  const freeWidth = wide ? width * 0.56 : width;
  const spanX = planet.ring === "saturn" ? 2.42 : 1.32; // in planet radii
  const spanY = planet.ring === "uranus" ? 2.25 : 1.32; // its ring stands upright
  const pixels = Math.min(freeWidth / 2 / spanX, height / 2 / spanY);
  const unitsPerPixel = (2 * 10 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) / height;
  const x = wide ? (freeWidth - width) / 2 : 0;

  useFrame((_, delta) => {
    // ease back to the slow idle spin after a drag
    spinRef.current.speed = THREE.MathUtils.damp(spinRef.current.speed, IDLE_SPIN, 1.6, delta);
    const scale = pixels * unitsPerPixel;
    const next = THREE.MathUtils.damp(group.current.scale.x, scale, 7, delta);
    group.current.scale.setScalar(next);
  });

  return (
    <group ref={group} position={[x * unitsPerPixel, 0, 0]} scale={0.001}>
      <PlanetBody
        planet={planet}
        map={map}
        noise={noise}
        light={light}
        spinRef={spinRef}
        detail={96}
        atmosphere={planet.name !== "Mercury"}
      />
    </group>
  );
}

export default function PlanetDetailView({
  planetName = "Earth",
  onClose,
  onNext,
  onPrev,
  nextPlanetName,
  prevPlanetName,
}) {
  const planet = PLANETS.find((p) => p.name === planetName) ?? PLANETS[2];
  const info = PLANET_DATA[planet.name];
  const [scrolled, setScrolled] = useState(false);
  const page = useRef();
  const spinRef = useRef({ speed: IDLE_SPIN });
  const drag = useRef(null);

  // Start each planet's story from the top
  useEffect(() => {
    page.current.scrollTop = 0;
  }, [planetName]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onNext();
      if (event.key === "ArrowLeft") onPrev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev]);

  function handleDragMove(event) {
    if (!drag.current) return;
    const seconds = Math.max(event.timeStamp - drag.current.time, 8) / 1000;
    const speed = ((event.clientX - drag.current.x) * 0.007) / seconds;
    spinRef.current.speed = THREE.MathUtils.clamp(speed, -7, 7);
    drag.current = { x: event.clientX, time: event.timeStamp };
  }

  return (
    <div
      className={`detail ${scrolled ? "is-scrolled" : ""}`}
      ref={page}
      style={{ "--planet": planet.glow }}
      onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 140)}
    >
      <div
        className="detail-stage"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, time: event.timeStamp };
        }}
        onPointerMove={handleDragMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <Canvas flat dpr={[1, 2]} camera={{ position: [0, 0, 10], fov: FIELD_OF_VIEW }}>
          <Stars count={320} width={34} height={20} z={-8} />
          <Suspense fallback={null}>
            <Planet key={planet.name} planet={planet} sharpPath={info.texture} spinRef={spinRef} />
          </Suspense>
        </Canvas>
      </div>

      <button className="button detail-back" onClick={onClose}>
        <ArrowIcon direction="left" />
        Solar System
      </button>

      <article className="detail-panel" key={planet.name}>
        <p className="detail-type">{info.type}</p>
        <h1>{planet.name}</h1>
        <p className="detail-intro">{info.intro}</p>

        <dl className="stats">
          {info.stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>
                {stat.value} <span>{stat.unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        {info.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.text}</p>
          </section>
        ))}
      </article>

      <nav className="detail-nav" aria-label="Other planets">
        <button className="button" onClick={onPrev}>
          <ArrowIcon direction="left" />
          {prevPlanetName}
        </button>
        <button className="button" onClick={onNext}>
          {nextPlanetName}
          <ArrowIcon direction="right" />
        </button>
      </nav>
    </div>
  );
}

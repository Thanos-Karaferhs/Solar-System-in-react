import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { PLANETS, smallTexture } from "./data/solarSystem.js";
import PLANET_DATA from "./data/planets.json";
import { ArrowIcon, CloseIcon, PlayIcon } from "./Icons.jsx";

// The 3D code is large, so it loads after the page itself has appeared
const SolarScene = lazy(() => import("./scene/SolarScene.jsx"));
const PlanetDetailView = lazy(() => import("./PlanetViewer.jsx"));
const GravityView = lazy(() =>
  import("./Gravity.jsx").then((m) => ({ default: m.GravityView })),
);

// The slider runs 0–1 and maps to 4–300 days per second, with finer control at
// the slow end where the inner planets are easiest to follow.
const SLOWEST = 4;
const FASTEST = 300;
const toDays = (slider) => SLOWEST * (FASTEST / SLOWEST) ** slider;
const toSlider = (days) => Math.log(days / SLOWEST) / Math.log(FASTEST / SLOWEST);

const prefersStill = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Loading() {
  return (
    <div className="loading" role="status">
      <div className="spinner" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

// Nearest planet to a tap, with a generous radius so small planets are easy to hit
function planetAt(targets, x, y) {
  let best = -1;
  let bestGap = Infinity;
  targets.forEach((target, i) => {
    if (!target.visible) return;
    const distance = Math.hypot(target.left - x, target.top - y);
    const gap = distance - target.radius;
    if (distance < Math.max(target.radius + 10, 26) && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}

export default function SolarSystem() {
  const [running, setRunning] = useState(() => !prefersStill());
  const [slider, setSlider] = useState(() => toSlider(12));
  const [selected, setSelected] = useState(-1); // index into PLANETS, -1 = none
  const [hovered, setHovered] = useState(-1);
  const [detailIndex, setDetailIndex] = useState(-1);
  const [showGravity, setShowGravity] = useState(false);
  const [ready, setReady] = useState(false);
  const [barHeight, setBarHeight] = useState(0);

  // Where each planet is in its year. Kept outside React state so the animation
  // never re-renders the page, and so it survives a trip to the detail view.
  const clock = useRef(PLANETS.map((p) => p.start));
  const targets = useRef(PLANETS.map(() => ({ visible: false })));
  const marker = useRef(null);

  const handleReady = useCallback(() => setReady(true), []);

  // The scene keeps its orbits clear of the bottom bar, whatever its height
  const measureBar = useCallback((bar) => {
    if (!bar) return;
    const observer = new ResizeObserver(() => setBarHeight(bar.offsetHeight));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const step = useCallback((by) => {
    setDetailIndex((i) => (i + by + PLANETS.length) % PLANETS.length);
  }, []);
  const handleNext = useCallback(() => step(1), [step]);
  const handlePrev = useCallback(() => step(-1), [step]);
  const handleCloseDetail = useCallback(() => {
    setSelected(detailIndex);
    setDetailIndex(-1);
  }, [detailIndex]);

  function openDetail(index) {
    setHovered(-1);
    setReady(false);
    setDetailIndex(index);
  }

  useEffect(() => {
    if (selected < 0 || detailIndex >= 0) return;
    const onKey = (event) => event.key === "Escape" && setSelected(-1);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, detailIndex]);

  if (showGravity) {
    return (
      <Suspense fallback={<Loading />}>
        <GravityView onClose={() => setShowGravity(false)} />
      </Suspense>
    );
  }

  if (detailIndex >= 0) {
    const nameAt = (i) => PLANETS[(i + PLANETS.length) % PLANETS.length].name;
    return (
      <Suspense fallback={<Loading />}>
        <PlanetDetailView
          planetName={nameAt(detailIndex)}
          onClose={handleCloseDetail}
          onNext={handleNext}
          onPrev={handlePrev}
          nextPlanetName={nameAt(detailIndex + 1)}
          prevPlanetName={nameAt(detailIndex - 1)}
        />
      </Suspense>
    );
  }

  const active = hovered >= 0 ? hovered : selected;
  const planet = PLANETS[selected];
  const days = toDays(slider);

  return (
    <main className="solar-system">
      <div
        className={`scene ${ready ? "is-ready" : ""}`}
        style={{ cursor: hovered >= 0 ? "pointer" : "default" }}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          setHovered(planetAt(targets.current, event.clientX, event.clientY));
        }}
        onPointerLeave={() => setHovered(-1)}
        onClick={(event) => {
          setSelected(planetAt(targets.current, event.clientX, event.clientY));
        }}
      >
        {barHeight > 0 && (
          <Suspense fallback={null}>
            <SolarScene
              clockRef={clock}
              running={running}
              daysPerSecond={days}
              active={active}
              bottomInset={barHeight}
              targetsRef={targets}
              markerRef={marker}
              onReady={handleReady}
            />
          </Suspense>
        )}
        <div className="marker" ref={marker} aria-hidden="true">
          <span>{PLANETS[active]?.name}</span>
        </div>
      </div>

      {!ready && <Loading />}

      <div className="hud">
        {planet && (
          <section className="card" key={planet.name} aria-label={planet.name}>
            <div className="card-text">
              <h2>{planet.name}</h2>
              <p>
                {PLANET_DATA[planet.name].type}, one year is{" "}
                {planet.period.toLocaleString("en")} days
              </p>
            </div>
            <button className="button button-primary" onClick={() => openDetail(selected)}>
              Explore
              <ArrowIcon direction="right" />
            </button>
            <button
              className="button button-icon"
              onClick={() => setSelected(-1)}
              aria-label="Close"
            >
              <CloseIcon />
            </button>
          </section>
        )}

        <div className="bar" ref={measureBar}>
          <header className="brand">
            <h1>Solar System</h1>
            <p>Sizes and distances are not to scale</p>
          </header>

          <nav className="dock" aria-label="Planets">
            {PLANETS.map((p, i) => (
              <button
                key={p.name}
                className="dock-planet"
                aria-pressed={selected === i}
                onClick={() => setSelected(selected === i ? -1 : i)}
              >
                <span
                  className={`ball ${p.ring === "saturn" ? "ball-ringed" : ""}`}
                  style={{
                    "--size": 0.6 + p.size * 0.4,
                    "--gain": p.gain ?? 1,
                    "--map": `url(${smallTexture(p.name)})`,
                  }}
                />
                {p.name}
              </button>
            ))}
          </nav>

          <div className="controls">
            <button
              className="button button-icon"
              onClick={() => setRunning((r) => !r)}
              aria-label={running ? "Pause" : "Play"}
            >
              <PlayIcon playing={running} />
            </button>
            <label className="speed">
              <span className="sr-only">Speed</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={slider}
                style={{ "--fill": `${slider * 100}%` }}
                aria-valuetext={`${Math.round(days)} days per second`}
                onChange={(e) => setSlider(parseFloat(e.target.value))}
              />
              <output>{Math.round(days)} days/s</output>
            </label>
          </div>
        </div>
      </div>
    </main>
  );
}

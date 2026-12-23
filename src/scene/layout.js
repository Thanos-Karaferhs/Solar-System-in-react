// Places the sun, orbits and planets on screen. One world unit is one CSS pixel,
// with (0, 0) in the middle of the screen and y pointing up.
//
// Every orbit is a long ellipse that starts behind the sun. On wide screens the
// sun fills the left edge and the orbits sweep right. On tall screens the whole
// picture turns so the sun sits at the top and the orbits hang down.
import { PLANETS } from "../data/solarSystem.js";

const WIDE = [0.13, 0.19, 0.25, 0.32, 0.47, 0.61, 0.75, 0.88];
const TALL = [0.11, 0.19, 0.27, 0.36, 0.52, 0.68, 0.81, 0.93];

// Planets move faster near the sun, as in Kepler's second law. This is gentler
// than the drawn ellipses would really give, so nothing whips past too quickly.
const ECCENTRICITY = 0.5;

export function computeLayout(width, height, bottomInset) {
  const tall = width < height * 0.9;
  const usable = height - bottomInset;
  const middle = bottomInset / 2; // centre of the area above the controls

  let sunRadius, sun, angle, reach, jupiter, halfHeight, inner, fan;
  if (tall) {
    sunRadius = Math.min(width * 0.66, usable * 0.42);
    sun = { x: -width * 0.1, y: height / 2 + sunRadius * 0.42 };
    angle = -Math.PI / 2 + 0.1;
    reach = usable - sunRadius * 0.58 - 34; // room for the info card
    jupiter = Math.min(width * 0.085, usable * 0.055);
    halfHeight = width * 0.36;
    inner = sunRadius * 0.35;
    fan = [0, 0.2];
  } else {
    sunRadius = Math.min(usable * 0.5, width * 0.27);
    sun = { x: -width / 2 - sunRadius * 0.35, y: middle - usable * 0.03 };
    reach = width - sunRadius * 0.65;
    angle = Math.asin(Math.min(0.16, (usable * 0.25) / (sunRadius + reach)));
    jupiter = Math.min(usable * 0.078, width * 0.055);
    halfHeight = usable * 0.29;
    inner = sunRadius * 0.6;
    fan = [0.1, 0.75];
  }

  const tips = tall ? TALL : WIDE;
  const outerTip = sunRadius + tips[tips.length - 1] * reach;

  const orbits = PLANETS.map((planet, i) => {
    const tip = sunRadius + tips[i] * reach;
    return {
      a: (tip + inner) / 2,
      c: (tip - inner) / 2,
      b: halfHeight * Math.sqrt(tip / outerTip),
      // outer orbits swing wider on the near side, which reads as perspective
      fan: fan[0] + ((fan[1] - fan[0]) * i) / (PLANETS.length - 1),
      radius: planet.size * jupiter,
    };
  });

  return { width, height, tall, sun, sunRadius, angle, orbits, jupiter };
}

// Point on an orbit. e = 0 is the tip far from the sun, positive e is the
// distant arm (passes behind the sun), negative e the near arm (in front).
export function orbitPoint(layout, orbit, e, out) {
  const s = Math.sin(e);
  const along = orbit.a * Math.cos(e) + orbit.c;
  const across = orbit.b * s * (s < 0 ? 1 - orbit.fan * s : 1);
  const cos = Math.cos(layout.angle);
  const sin = Math.sin(layout.angle);
  out.x = layout.sun.x + along * cos - across * sin;
  out.y = layout.sun.y + along * sin + across * cos;
  out.near = -s; // 1 = closest to the viewer, -1 = farthest away
  return out;
}

// Turns "fraction of the year since the far tip" into the ellipse angle.
export function turnToAngle(turn) {
  const mean = (turn - Math.floor(turn + 0.5)) * Math.PI * 2;
  let e = mean;
  for (let i = 0; i < 6; i++) {
    e -= (e + ECCENTRICITY * Math.sin(e) - mean) / (1 + ECCENTRICITY * Math.cos(e));
  }
  return e;
}

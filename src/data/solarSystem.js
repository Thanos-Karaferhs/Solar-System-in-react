// Everything the scenes need to know about each planet.
//   size      radius relative to Jupiter (exaggerated so the small ones stay visible)
//   period    real orbital period in days
//   start     where on its orbit the planet begins (0 = the far tip, in turns)
//   tilt      [x, y, z] rotation of the planet and its rings, in radians
//   gain      brightens textures that are too dark on screen
//   face      starting rotation, to open on a recognisable side
//   glow      colour of the thin atmosphere on the lit edge
export const PLANETS = [
  { name: "Mercury", size: 0.26, period: 88, start: -0.13, tilt: [0.1, 0, 0], glow: "#6b5f55" },
  { name: "Venus", size: 0.4, period: 225, start: -0.09, tilt: [0.1, 0, -0.05], glow: "#e8b768" },
  { name: "Earth", size: 0.42, period: 365, start: -0.035, tilt: [0.15, 0, -0.41], glow: "#5aa9ff", gain: 1.75, face: -1.1 },
  { name: "Mars", size: 0.33, period: 687, start: 0.06, tilt: [0.15, 0, -0.44], glow: "#e08a5c" },
  { name: "Jupiter", size: 1, period: 4333, start: -0.04, tilt: [0.1, 0, -0.12], glow: "#e0b48c" },
  { name: "Saturn", size: 0.8, period: 10759, start: 0.05, tilt: [0.3, 0, -0.36], glow: "#ecd9a4", ring: "saturn" },
  { name: "Uranus", size: 0.55, period: 30687, start: 0.055, tilt: [0, 0.32, 1.38], glow: "#a9e3ea", ring: "uranus" },
  { name: "Neptune", size: 0.55, period: 60190, start: 0.04, tilt: [0.15, 0, -0.49], glow: "#5f8bff" },
];

// 1024px versions: light enough for phones, and shared by the home scene,
// the planet dock and the first paint of the detail view.
export const smallTexture = (name) =>
  `/assets/textures/1k/${name.toLowerCase()}.webp`;

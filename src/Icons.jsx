const base = {
  viewBox: "0 0 20 20",
  width: 20,
  height: 20,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export function ArrowIcon({ direction }) {
  return (
    <svg {...base}>
      <path d={direction === "left" ? "M16 10H4m5-5-5 5 5 5" : "M4 10h12m-5-5 5 5-5 5"} />
    </svg>
  );
}

export function PlayIcon({ playing }) {
  return (
    <svg {...base} fill="currentColor" stroke="none">
      {playing ? (
        <path d="M5.5 4h3v12h-3zM11.5 4h3v12h-3z" />
      ) : (
        <path d="M6 3.5v13L16.5 10z" />
      )}
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg {...base}>
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}

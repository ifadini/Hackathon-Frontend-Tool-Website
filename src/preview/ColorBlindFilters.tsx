/** SVG colour-matrix filters for colour-blindness simulation (purely visual). */
const MATRICES = {
  protanopia: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0',
  deuteranopia: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0',
  tritanopia: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0',
} as const;

export function ColorBlindFilters() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {Object.entries(MATRICES).map(([k, v]) => (
          <filter key={k} id={`ps-cb-${k}`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={v} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

export function getCircleEraserCursor(size: number = 20): string {
  const half = size / 2;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         width="${size}" height="${size}"
         viewBox="0 0 ${size} ${size}">
      <circle
        cx="${half}"
        cy="${half}"
        r="${half - 2}"
        fill="rgba(148,163,184,0.22)"
        stroke="#ffffff"
        stroke-width="2.5"
      />
      <circle
        cx="${half}"
        cy="${half}"
        r="${half - 2}"
        fill="none"
        stroke="#1e293b"
        stroke-width="1.25"
        stroke-dasharray="3,2"
      />
    </svg>
  `;

  const encoded = encodeURIComponent(svg);
  return `url("data:image/svg+xml,${encoded}") ${half} ${half}, crosshair`;
}
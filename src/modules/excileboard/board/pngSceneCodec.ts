const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const EXCILE_KEYWORD = "application/vnd.excileboard+json";
const EXCALIDRAW_KEYWORD = "application/vnd.excalidraw+json";
const SVG_META_OPEN = '<metadata id="excileboard-scene"><![CDATA[';
const SVG_META_CLOSE = "]]></metadata>";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeUint32BE(out: Uint8Array, offset: number, val: number) {
  out[offset] = (val >>> 24) & 0xff;
  out[offset + 1] = (val >>> 16) & 0xff;
  out[offset + 2] = (val >>> 8) & 0xff;
  out[offset + 3] = val & 0xff;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function isPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

export function embedSceneInPNGBytes(pngBytes: Uint8Array, sceneJson: string): Uint8Array {
  if (!isPngSignature(pngBytes)) return pngBytes;

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(EXCILE_KEYWORD);
  const valBytes = encoder.encode(sceneJson);
  const payload = new Uint8Array(keyBytes.length + 1 + valBytes.length);
  payload.set(keyBytes, 0);
  payload[keyBytes.length] = 0; // null separator per PNG tEXt spec
  payload.set(valBytes, keyBytes.length + 1);

  const typeAndData = new Uint8Array(4 + payload.length);
  typeAndData.set([116, 69, 88, 116], 0); // "tEXt"
  typeAndData.set(payload, 4);

  const textChunk = new Uint8Array(12 + payload.length);
  writeUint32BE(textChunk, 0, payload.length);
  textChunk.set(typeAndData, 4);
  writeUint32BE(textChunk, 4 + typeAndData.length, crc32(typeAndData));

  // Locate IEND chunk and splice right before it
  let offset = 8;
  let iendStart = pngBytes.length;
  while (offset + 12 <= pngBytes.length) {
    const len = readUint32BE(pngBytes, offset);
    const cType = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7],
    );
    if (cType === "IEND") {
      iendStart = offset;
      break;
    }
    offset += 12 + len;
  }

  const out = new Uint8Array(pngBytes.length + textChunk.length);
  out.set(pngBytes.subarray(0, iendStart), 0);
  out.set(textChunk, iendStart);
  out.set(pngBytes.subarray(iendStart), iendStart + textChunk.length);
  return out;
}

export function embedSceneInPNGDataUrl(pngDataUrl: string, sceneJson: string): string {
  const idx = pngDataUrl.indexOf("base64,");
  if (idx === -1) return pngDataUrl;
  const rawBytes = base64ToUint8(pngDataUrl.slice(idx + 7));
  const withScene = embedSceneInPNGBytes(rawBytes, sceneJson);
  return `data:image/png;base64,${uint8ToBase64(withScene)}`;
}

export function extractSceneFromPNGBytes(pngBytes: Uint8Array): string | null {
  if (!isPngSignature(pngBytes)) return null;
  const decoder = new TextDecoder();
  let offset = 8;
  while (offset + 12 <= pngBytes.length) {
    const len = readUint32BE(pngBytes, offset);
    if (offset + 12 + len > pngBytes.length) break;
    const cType = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7],
    );
    if (cType === "tEXt") {
      const data = pngBytes.subarray(offset + 8, offset + 8 + len);
      const nullIdx = data.indexOf(0);
      if (nullIdx > 0) {
        const key = decoder.decode(data.subarray(0, nullIdx));
        if (key === EXCILE_KEYWORD || key === EXCALIDRAW_KEYWORD) {
          return decoder.decode(data.subarray(nullIdx + 1));
        }
      }
    }
    if (cType === "IEND") break;
    offset += 12 + len;
  }
  return null;
}

export function embedSceneInSVG(svg: string, sceneJson: string): string {
  const safe = sceneJson.replace(/\]\]>/g, "]]]]><![CDATA[>");
  const metaTag = `${SVG_META_OPEN}${safe}${SVG_META_CLOSE}`;
  const closeIdx = svg.lastIndexOf("</svg>");
  if (closeIdx === -1) return svg;
  return `${svg.slice(0, closeIdx)}${metaTag}${svg.slice(closeIdx)}`;
}

export function extractSceneFromSVG(svgText: string): string | null {
  const start = svgText.indexOf(SVG_META_OPEN);
  if (start === -1) return null;
  const bodyStart = start + SVG_META_OPEN.length;
  const end = svgText.indexOf(SVG_META_CLOSE, bodyStart);
  if (end === -1) return null;
  return svgText.slice(bodyStart, end).replace(/\]\]><!\[CDATA\[>/g, "]]>");
}

export function invertHexForExport(color: string): string {
  if (!color || color === "transparent") return color;
  if (!color.startsWith("#")) return color;
  let hex = color.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (hex.length !== 6) return color;

  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  let l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  l = 1 - l;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rr: number;
  let gg: number;
  let bb: number;
  if (h < 60) [rr, gg, bb] = [c, x, 0];
  else if (h < 120) [rr, gg, bb] = [x, c, 0];
  else if (h < 180) [rr, gg, bb] = [0, c, x];
  else if (h < 240) [rr, gg, bb] = [0, x, c];
  else if (h < 300) [rr, gg, bb] = [x, 0, c];
  else [rr, gg, bb] = [c, 0, x];

  const toByte = (v: number) =>
    Math.max(0, Math.min(255, Math.round((v + m) * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toByte(rr)}${toByte(gg)}${toByte(bb)}`;
}

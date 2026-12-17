import type { FillStyle, RoughnessLevel } from "../../types/element";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roughSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rand: () => number,
  roughness: RoughnessLevel,
  passes = 2,
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return "";
  if (roughness === 0) {
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }

  const nx = -dy / len;
  const ny = dx / len;
  const maxOffset = roughness === 1 ? 1.8 : 3.2;
  const bow = Math.min(maxOffset, len * 0.028);
  const parts: string[] = [];

  for (let p = 0; p < passes; p++) {
    const endJitter = bow * 0.7;
    const sx = x1 + (rand() - 0.5) * endJitter;
    const sy = y1 + (rand() - 0.5) * endJitter;
    const ex = x2 + (rand() - 0.5) * endJitter;
    const ey = y2 + (rand() - 0.5) * endJitter;
    const mid1T = 0.35 + (rand() - 0.5) * 0.1;
    const mid2T = 0.68 + (rand() - 0.5) * 0.1;
    const off1 = (rand() - 0.5) * 2 * bow;
    const off2 = (rand() - 0.5) * 2 * bow;
    const c1x = x1 + dx * mid1T + nx * off1;
    const c1y = y1 + dy * mid1T + ny * off1;
    const c2x = x1 + dx * mid2T + nx * off2;
    const c2y = y1 + dy * mid2T + ny * off2;
    parts.push(
      `M ${sx.toFixed(2)} ${sy.toFixed(2)} C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${ex.toFixed(2)} ${ey.toFixed(2)}`,
    );
  }
  return parts.join(" ");
}

export function buildRoughLinePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  roughness: RoughnessLevel,
): string {
  const rand = mulberry32(seed);
  return roughSegment(x1, y1, x2, y2, rand, roughness, roughness === 0 ? 1 : 2);
}

export function buildRoughRectPaths(
  width: number,
  height: number,
  radius: number,
  seed: number,
  roughness: RoughnessLevel,
): { strokePath: string; clipPath: string } {
  const w = Math.max(width, 2);
  const h = Math.max(height, 2);
  const x = -w / 2;
  const y = -h / 2;
  const r = Math.min(Math.max(0, radius), w / 4, h / 4);

  const clipPath =
    r > 0
      ? `M ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} L ${x + r} ${y + h} Q ${x} ${y + h} ${x} ${y + h - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`
      : `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;

  if (roughness === 0) {
    return { strokePath: clipPath, clipPath };
  }

  const rand = mulberry32(seed);
  const passes = roughness === 2 ? 2 : 1;
  const segs: string[] = [];

  if (r > 0) {
    segs.push(roughSegment(x + r, y, x + w - r, y, rand, roughness, passes));
    segs.push(`M ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r}`);
    segs.push(roughSegment(x + w, y + r, x + w, y + h - r, rand, roughness, passes));
    segs.push(`M ${x + w} ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h}`);
    segs.push(roughSegment(x + w - r, y + h, x + r, y + h, rand, roughness, passes));
    segs.push(`M ${x + r} ${y + h} Q ${x} ${y + h} ${x} ${y + h - r}`);
    segs.push(roughSegment(x, y + h - r, x, y + r, rand, roughness, passes));
    segs.push(`M ${x} ${y + r} Q ${x} ${y} ${x + r} ${y}`);
    if (roughness >= 1) {
      segs.push(roughSegment(x + r, y, x + w - r, y, rand, roughness, 1));
      segs.push(roughSegment(x + w, y + r, x + w, y + h - r, rand, roughness, 1));
      segs.push(roughSegment(x + w - r, y + h, x + r, y + h, rand, roughness, 1));
      segs.push(roughSegment(x, y + h - r, x, y + r, rand, roughness, 1));
    }
  } else {
    segs.push(roughSegment(x, y, x + w, y, rand, roughness, 2));
    segs.push(roughSegment(x + w, y, x + w, y + h, rand, roughness, 2));
    segs.push(roughSegment(x + w, y + h, x, y + h, rand, roughness, 2));
    segs.push(roughSegment(x, y + h, x, y, rand, roughness, 2));
  }

  return { strokePath: segs.filter(Boolean).join(" "), clipPath };
}

export function buildRoughEllipsePaths(
  width: number,
  height: number,
  seed: number,
  roughness: RoughnessLevel,
): { strokePath: string; clipPath: string } {
  const rx = Math.max(width / 2, 1);
  const ry = Math.max(height / 2, 1);
  const clipPath = `M ${rx} 0 A ${rx} ${ry} 0 1 0 ${-rx} 0 A ${rx} ${ry} 0 1 0 ${rx} 0 Z`;

  if (roughness === 0) {
    return { strokePath: clipPath, clipPath };
  }

  const rand = mulberry32(seed);
  const steps = 20;
  const maxErr = roughness === 1 ? 1.8 : 3.4;
  const passes = 2;
  const parts: string[] = [];

  for (let pass = 0; pass < passes; pass++) {
    const pts: { x: number; y: number }[] = [];
    const angleOff = rand() * Math.PI * 2;
    for (let i = 0; i <= steps; i++) {
      const theta = angleOff + (i / steps) * Math.PI * 2;
      const rxJ = rx + (rand() - 0.5) * maxErr;
      const ryJ = ry + (rand() - 0.5) * maxErr;
      pts.push({ x: Math.cos(theta) * rxJ, y: Math.sin(theta) * ryJ });
    }
    const seg: string[] = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];
    for (let i = 0; i < steps; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      const my = (p0.y + p1.y) / 2;
      seg.push(`Q ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`);
    }
    parts.push(seg.join(" "));
  }

  return { strokePath: parts.join(" "), clipPath };
}

export function buildRoughDiamondPaths(
  width: number,
  height: number,
  radius: number,
  seed: number,
  roughness: RoughnessLevel,
): { strokePath: string; clipPath: string } {
  const w = Math.max(width, 2);
  const h = Math.max(height, 2);
  const top = { x: 0, y: -h / 2 };
  const right = { x: w / 2, y: 0 };
  const bottom = { x: 0, y: h / 2 };
  const left = { x: -w / 2, y: 0 };
  const pts = [top, right, bottom, left];

  const offsetTowards = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    dist: number,
  ) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: from.x + (dx * dist) / len, y: from.y + (dy * dist) / len };
  };

  let clipPath: string;
  const r = Math.min(Math.max(0, radius), Math.min(w, h) / 4);
  if (r <= 0) {
    clipPath = `M ${top.x} ${top.y} L ${right.x} ${right.y} L ${bottom.x} ${bottom.y} L ${left.x} ${left.y} Z`;
  } else {
    const path: string[] = [];
    for (let i = 0; i < 4; i++) {
      const curr = pts[i];
      const prev = pts[(i + 3) % 4];
      const next = pts[(i + 1) % 4];
      const fromPrev = offsetTowards(curr, prev, r);
      const toNext = offsetTowards(curr, next, r);
      path.push(i === 0 ? `M ${fromPrev.x} ${fromPrev.y}` : `L ${fromPrev.x} ${fromPrev.y}`);
      path.push(`Q ${curr.x} ${curr.y} ${toNext.x} ${toNext.y}`);
    }
    path.push("Z");
    clipPath = path.join(" ");
  }

  if (roughness === 0) {
    return { strokePath: clipPath, clipPath };
  }

  const rand = mulberry32(seed);
  const segs: string[] = [];
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    segs.push(roughSegment(a.x, a.y, b.x, b.y, rand, roughness, 2));
  }
  return { strokePath: segs.filter(Boolean).join(" "), clipPath };
}

export function buildFillPatternPath(
  width: number,
  height: number,
  fillStyle: FillStyle,
  seed: number,
): string {
  if (fillStyle === "solid") return "";

  const w = Math.max(width, 2);
  const h = Math.max(height, 2);
  const rand = mulberry32(seed + 97);
  const parts: string[] = [];

  if (fillStyle === "dots") {
    const spacing = 12;
    const r = 1.8;
    for (let x = -w / 2 + 6; x <= w / 2 - 2; x += spacing) {
      for (let y = -h / 2 + 6; y <= h / 2 - 2; y += spacing) {
        const jx = x + (rand() - 0.5) * 1.5;
        const jy = y + (rand() - 0.5) * 1.5;
        parts.push(
          `M ${(jx + r).toFixed(1)} ${jy.toFixed(1)} A ${r} ${r} 0 1 0 ${(jx - r).toFixed(1)} ${jy.toFixed(1)} A ${r} ${r} 0 1 0 ${(jx + r).toFixed(1)} ${jy.toFixed(1)}`,
        );
      }
    }
    return parts.join(" ");
  }

  const diag = w + h;
  const step = fillStyle === "cross-hatch" ? 11 : 9;
  const minC = -diag / 2;
  const maxC = diag / 2;

  if (fillStyle === "zigzag") {
    let forward = true;
    const cmds: string[] = [];
    for (let c = minC; c <= maxC; c += step) {
      const x1 = -w / 2 - 4;
      const y1 = c - x1;
      const x2 = w / 2 + 4;
      const y2 = c - x2;
      if (cmds.length === 0) {
        cmds.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)}`);
      }
      if (forward) {
        cmds.push(`L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      } else {
        cmds.push(`L ${x1.toFixed(1)} ${y1.toFixed(1)}`);
      }
      forward = !forward;
    }
    return cmds.join(" ");
  }

  // hachure & cross-hatch
  for (let c = minC; c <= maxC; c += step) {
    const j = (rand() - 0.5) * 2;
    const x1 = -w / 2 - 4;
    const y1 = c - x1 + j;
    const x2 = w / 2 + 4;
    const y2 = c - x2 - j;
    parts.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
  }

  if (fillStyle === "cross-hatch") {
    for (let c = minC; c <= maxC; c += step) {
      const j = (rand() - 0.5) * 2;
      const x1 = -w / 2 - 4;
      const y1 = c + x1 + j;
      const x2 = w / 2 + 4;
      const y2 = c + x2 - j;
      parts.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    }
  }

  return parts.join(" ");
}

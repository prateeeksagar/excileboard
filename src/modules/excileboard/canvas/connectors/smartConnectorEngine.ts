import { buildRoughLinePath } from "../rough/roughEngine";
import type { ArrowHeadType, ArrowRouting } from "../../types/element";

export type BindingSide = "top" | "right" | "bottom" | "left" | "auto";
export type ConnectorDragLineMode = "move" | "vertical" | "bend";

export interface ConnectorAnchor {
  x: number; // normalized [0..1] along box width
  y: number; // normalized [0..1] along box height
  side: BindingSide;
}

export interface ShapeGeometryInfo {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
}

export interface ConnectorPoint {
  x: number;
  y: number;
}

export interface SmartConnectorResult {
  path: string;
  midX: number;
  midY: number;
  polyline: ConnectorPoint[];
  bendHandle: {
    x: number;
    y: number;
    kind: "straight" | "curved" | "elbow";
    axis?: "x" | "y";
  };
  segmentMidpoints: Array<{ x: number; y: number; insertIndex: number }>;
}

function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  deg: number,
): ConnectorPoint {
  if (!deg) return { x: px, y: py };
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function getShapeCardinalPorts(
  shape: ShapeGeometryInfo,
): Array<{ x: number; y: number; side: Exclude<BindingSide, "auto">; anchor: ConnectorAnchor }> {
  const cx = shape.x + shape.width / 2;
  const cy = shape.y + shape.height / 2;
  const angle = shape.angle ?? 0;

  const raw: Array<{
    ax: number;
    ay: number;
    side: Exclude<BindingSide, "auto">;
  }> = [
    { ax: 0.5, ay: 0, side: "top" },
    { ax: 1, ay: 0.5, side: "right" },
    { ax: 0.5, ay: 1, side: "bottom" },
    { ax: 0, ay: 0.5, side: "left" },
  ];

  return raw.map(({ ax, ay, side }) => {
    const lx = shape.x + shape.width * ax;
    const ly = shape.y + shape.height * ay;
    const pt = rotatePoint(lx, ly, cx, cy, angle);
    return {
      x: pt.x,
      y: pt.y,
      side,
      anchor: { x: ax, y: ay, side },
    };
  });
}

function projectRayToShapeBoundary(
  type: string,
  hw: number,
  hh: number,
  dx: number,
  dy: number,
): { x: number; y: number } {
  if (hw <= 0 || hh <= 0 || (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6)) {
    return { x: hw, y: 0 };
  }

  if (type === "circle") {
    const denom = Math.hypot(dx / hw, dy / hh) || 1;
    return { x: dx / denom, y: dy / denom };
  }

  if (type === "diamond") {
    const denom = Math.abs(dx) / hw + Math.abs(dy) / hh || 1;
    return { x: dx / denom, y: dy / denom };
  }

  const tx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  return { x: dx * t, y: dy * t };
}

export function inferBindingSide(
  anchorX: number,
  anchorY: number,
): Exclude<BindingSide, "auto"> {
  const dists: Array<{ side: Exclude<BindingSide, "auto">; d: number }> = [
    { side: "top", d: anchorY },
    { side: "right", d: 1 - anchorX },
    { side: "bottom", d: 1 - anchorY },
    { side: "left", d: anchorX },
  ];
  dists.sort((a, b) => a.d - b.d);
  return dists[0].side;
}

export function computeAnchorFromPoint(
  shape: ShapeGeometryInfo,
  sceneX: number,
  sceneY: number,
): ConnectorAnchor {
  const w = Math.max(shape.width, 1);
  const h = Math.max(shape.height, 1);
  const cx = shape.x + w / 2;
  const cy = shape.y + h / 2;
  const local = rotatePoint(sceneX, sceneY, cx, cy, -(shape.angle ?? 0));

  const ax = Math.max(0, Math.min(1, (local.x - shape.x) / w));
  const ay = Math.max(0, Math.min(1, (local.y - shape.y) / h));
  const side = inferBindingSide(ax, ay);

  // Snap to edge coordinate for clean edge-sliding
  let snappedX = ax;
  let snappedY = ay;
  if (side === "top") snappedY = 0;
  else if (side === "bottom") snappedY = 1;
  else if (side === "left") snappedX = 0;
  else if (side === "right") snappedX = 1;

  return { x: snappedX, y: snappedY, side };
}

export function resolveBoundEndpoint(
  shape: ShapeGeometryInfo,
  targetX: number,
  targetY: number,
  anchor?: ConnectorAnchor | null,
  gap = 4,
): { x: number; y: number; side: Exclude<BindingSide, "auto"> } {
  const w = Math.max(shape.width, 2);
  const h = Math.max(shape.height, 2);
  const hw = w / 2;
  const hh = h / 2;
  const cx = shape.x + hw;
  const cy = shape.y + hh;
  const angle = shape.angle ?? 0;

  if (anchor && anchor.side !== "auto") {
    let lx = shape.x + w * anchor.x;
    let ly = shape.y + h * anchor.y;

    // Project edge point onto diamond/ellipse perimeter when not at cardinal centers
    if (shape.type === "circle" || shape.type === "diamond") {
      const ray = projectRayToShapeBoundary(
        shape.type,
        hw,
        hh,
        lx - cx,
        ly - cy,
      );
      lx = cx + ray.x;
      ly = cy + ray.y;
    }

    const normal =
      anchor.side === "top"
        ? { nx: 0, ny: -1 }
        : anchor.side === "right"
          ? { nx: 1, ny: 0 }
          : anchor.side === "bottom"
            ? { nx: 0, ny: 1 }
            : { nx: -1, ny: 0 };

    const gapped = rotatePoint(
      lx + normal.nx * gap,
      ly + normal.ny * gap,
      cx,
      cy,
      angle,
    );
    return { x: gapped.x, y: gapped.y, side: anchor.side };
  }

  // Dynamic perimeter aiming toward targetX, targetY
  const localTarget = rotatePoint(targetX, targetY, cx, cy, -angle);
  const dx = localTarget.x - cx;
  const dy = localTarget.y - cy;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) {
    const rightPt = rotatePoint(cx + hw + gap, cy, cx, cy, angle);
    return { x: rightPt.x, y: rightPt.y, side: "right" };
  }

  const hit = projectRayToShapeBoundary(shape.type, hw, hh, dx, dy);
  const side =
    Math.abs(hit.x / hw) >= Math.abs(hit.y / hh)
      ? hit.x >= 0
        ? "right"
        : "left"
      : hit.y >= 0
        ? "bottom"
        : "top";

  const ux = dx / len;
  const uy = dy / len;
  const worldPt = rotatePoint(
    cx + hit.x + ux * gap,
    cy + hit.y + uy * gap,
    cx,
    cy,
    angle,
  );
  return { x: worldPt.x, y: worldPt.y, side };
}

function sideVector(side: Exclude<BindingSide, "auto">): ConnectorPoint {
  switch (side) {
    case "top":
      return { x: 0, y: -1 };
    case "right":
      return { x: 1, y: 0 };
    case "bottom":
      return { x: 0, y: 1 };
    case "left":
      return { x: -1, y: 0 };
  }
}

function inferPairSides(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  explicitStart?: BindingSide,
  explicitEnd?: BindingSide,
): {
  startSide: Exclude<BindingSide, "auto">;
  endSide: Exclude<BindingSide, "auto">;
} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const defaultHorizontal = Math.abs(dx) >= Math.abs(dy);

  const startSide: Exclude<BindingSide, "auto"> =
    explicitStart && explicitStart !== "auto"
      ? explicitStart
      : defaultHorizontal
        ? dx >= 0
          ? "right"
          : "left"
        : dy >= 0
          ? "bottom"
          : "top";

  const endSide: Exclude<BindingSide, "auto"> =
    explicitEnd && explicitEnd !== "auto"
      ? explicitEnd
      : defaultHorizontal
        ? dx >= 0
          ? "left"
          : "right"
        : dy >= 0
          ? "top"
          : "bottom";

  return { startSide, endSide };
}

function simplifyCollinear(pts: ConnectorPoint[]): ConnectorPoint[] {
  if (pts.length <= 2) return pts;
  const deduped: ConnectorPoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.5) {
      deduped.push(pts[i]);
    }
  }
  if (deduped.length <= 2) return deduped;

  const out: ConnectorPoint[] = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i++) {
    const a = out[out.length - 1];
    const b = deduped[i];
    const c = deduped[i + 1];
    const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    if (cross > 0.5) {
      out.push(b);
    }
  }
  out.push(deduped[deduped.length - 1]);
  return out;
}

export function routeOrthogonalElbow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  startSideIn?: BindingSide,
  endSideIn?: BindingSide,
  elbowOffset = 0,
): {
  points: ConnectorPoint[];
  bridgeAxis: "x" | "y";
  bridgeMid: ConnectorPoint;
} {
  const { startSide, endSide } = inferPairSides(
    x1,
    y1,
    x2,
    y2,
    startSideIn,
    endSideIn,
  );
  const sv = sideVector(startSide);
  const ev = sideVector(endSide);
  const stub = 24;
  const p1s = { x: x1 + sv.x * stub, y: y1 + sv.y * stub };
  const p2e = { x: x2 + ev.x * stub, y: y2 + ev.y * stub };

  const startHoriz = startSide === "left" || startSide === "right";
  const endHoriz = endSide === "left" || endSide === "right";

  let raw: ConnectorPoint[];
  let bridgeAxis: "x" | "y";

  if (startHoriz && endHoriz) {
    // Both horizontal exits -> bridge is vertical (moves left/right in X)
    const dirOk =
      (startSide === "right" && x2 >= p1s.x && endSide === "left") ||
      (startSide === "left" && x2 <= p1s.x && endSide === "right");
    if (dirOk) {
      const mx = (p1s.x + p2e.x) / 2 + elbowOffset;
      raw = [
        { x: x1, y: y1 },
        { x: mx, y: y1 },
        { x: mx, y: y2 },
        { x: x2, y: y2 },
      ];
      bridgeAxis = "x";
    } else {
      // Wrap-around U/S route vertically shifted by elbowOffset
      const baseDetourY =
        Math.abs(y1 - y2) > 40
          ? (y1 + y2) / 2
          : Math.min(y1, y2) - 44;
      const midY = baseDetourY + elbowOffset;
      raw = [
        { x: x1, y: y1 },
        p1s,
        { x: p1s.x, y: midY },
        { x: p2e.x, y: midY },
        p2e,
        { x: x2, y: y2 },
      ];
      bridgeAxis = "y";
    }
  } else if (!startHoriz && !endHoriz) {
    // Both vertical exits -> bridge is horizontal (moves up/down in Y)
    const dirOk =
      (startSide === "bottom" && y2 >= p1s.y && endSide === "top") ||
      (startSide === "top" && y2 <= p1s.y && endSide === "bottom");
    if (dirOk) {
      const my = (p1s.y + p2e.y) / 2 + elbowOffset;
      raw = [
        { x: x1, y: y1 },
        { x: x1, y: my },
        { x: x2, y: my },
        { x: x2, y: y2 },
      ];
      bridgeAxis = "y";
    } else {
      const baseDetourX =
        Math.abs(x1 - x2) > 40
          ? (x1 + x2) / 2
          : Math.max(x1, x2) + 44;
      const midX = baseDetourX + elbowOffset;
      raw = [
        { x: x1, y: y1 },
        p1s,
        { x: midX, y: p1s.y },
        { x: midX, y: p2e.y },
        p2e,
        { x: x2, y: y2 },
      ];
      bridgeAxis = "x";
    }
  } else if (startHoriz && !endHoriz) {
    const cornerOk =
      ((startSide === "right" && x2 >= p1s.x) ||
        (startSide === "left" && x2 <= p1s.x)) &&
      ((endSide === "top" && y1 <= p2e.y) ||
        (endSide === "bottom" && y1 >= p2e.y));
    if (cornerOk && Math.abs(elbowOffset) < 0.5) {
      raw = [
        { x: x1, y: y1 },
        { x: x2, y: y1 },
        { x: x2, y: y2 },
      ];
      bridgeAxis = "y";
    } else {
      const mx = p1s.x + (elbowOffset || (p2e.x - p1s.x) * 0.5);
      raw = [
        { x: x1, y: y1 },
        { x: mx, y: y1 },
        { x: mx, y: p2e.y },
        p2e,
        { x: x2, y: y2 },
      ];
      bridgeAxis = "x";
    }
  } else {
    // !startHoriz && endHoriz
    const cornerOk =
      ((startSide === "bottom" && y2 >= p1s.y) ||
        (startSide === "top" && y2 <= p1s.y)) &&
      ((endSide === "left" && x1 <= p2e.x) ||
        (endSide === "right" && x1 >= p2e.x));
    if (cornerOk && Math.abs(elbowOffset) < 0.5) {
      raw = [
        { x: x1, y: y1 },
        { x: x1, y: y2 },
        { x: x2, y: y2 },
      ];
      bridgeAxis = "x";
    } else {
      const my = p1s.y + (elbowOffset || (p2e.y - p1s.y) * 0.5);
      raw = [
        { x: x1, y: y1 },
        { x: x1, y: my },
        { x: p2e.x, y: my },
        p2e,
        { x: x2, y: y2 },
      ];
      bridgeAxis = "y";
    }
  }

  const points = simplifyCollinear(raw);
  const midIdx = Math.floor(points.length / 2);
  let bridgeMid: ConnectorPoint;
  if (points.length >= 2) {
    const a = points[Math.max(0, midIdx - 1)];
    const b = points[Math.min(points.length - 1, midIdx)];
    bridgeMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  } else {
    bridgeMid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  }

  return { points, bridgeAxis, bridgeMid };
}

function buildRoundedOrthoPath(points: ConnectorPoint[], radius = 8): string {
  if (points.length <= 2) {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, d1 / 2.2, d2 / 2.2);

    if (r < 1.5) {
      cmds.push(`L ${curr.x} ${curr.y}`);
      continue;
    }

    const ax = curr.x - ((curr.x - prev.x) / d1) * r;
    const ay = curr.y - ((curr.y - prev.y) / d1) * r;
    const bx = curr.x + ((next.x - curr.x) / d2) * r;
    const by = curr.y + ((next.y - curr.y) / d2) * r;

    cmds.push(`L ${ax} ${ay}`);
    cmds.push(`Q ${curr.x} ${curr.y} ${bx} ${by}`);
  }
  const last = points[points.length - 1];
  cmds.push(`L ${last.x} ${last.y}`);
  return cmds.join(" ");
}

function buildCatmullRomPath(points: ConnectorPoint[]): string {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    cmds.push(`C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`);
  }
  return cmds.join(" ");
}

function buildArrowHeadMarkup(
  tipX: number,
  tipY: number,
  angle: number,
  headType: ArrowHeadType,
): string {
  if (headType === "none") return "";
  if (headType === "arrow") {
    const head = 14;
    const spread = Math.PI / 7;
    const bx1 = tipX - head * Math.cos(angle - spread);
    const by1 = tipY - head * Math.sin(angle - spread);
    const bx2 = tipX - head * Math.cos(angle + spread);
    const by2 = tipY - head * Math.sin(angle + spread);
    return `M ${bx1} ${by1} L ${tipX} ${tipY} L ${bx2} ${by2}`;
  }
  if (headType === "bar") {
    const half = 8;
    const perp = angle + Math.PI / 2;
    const px1 = tipX + half * Math.cos(perp);
    const py1 = tipY + half * Math.sin(perp);
    const px2 = tipX - half * Math.cos(perp);
    const py2 = tipY - half * Math.sin(perp);
    return `M ${px1} ${py1} L ${px2} ${py2}`;
  }
  const r = 4.5;
  return `M ${tipX + r} ${tipY} A ${r} ${r} 0 1 0 ${tipX - r} ${tipY} A ${r} ${r} 0 1 0 ${tipX + r} ${tipY}`;
}

export function buildSmartConnectorGeometry(options: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  startHead?: ArrowHeadType;
  endHead?: ArrowHeadType;
  routing?: ArrowRouting;
  seed?: number;
  roughness?: 0 | 1 | 2;
  waypoints?: ConnectorPoint[];
  curveOffset?: number | null;
  elbowOffset?: number;
  startSide?: BindingSide;
  endSide?: BindingSide;
}): SmartConnectorResult {
  const {
    x1,
    y1,
    x2,
    y2,
    startHead = "none",
    endHead = "arrow",
    routing = "straight",
    seed = 1,
    roughness = 0,
    waypoints = [],
    curveOffset = null,
    elbowOffset = 0,
    startSide = "auto",
    endSide = "auto",
  } = options;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);

  let shaft: string;
  let polyline: ConnectorPoint[] = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  let startAngle = Math.atan2(dy, dx) + Math.PI;
  let endAngle = Math.atan2(dy, dx);
  let midX = (x1 + x2) / 2;
  let midY = (y1 + y2) / 2;
  let bendHandle: SmartConnectorResult["bendHandle"];

  if (waypoints.length > 0) {
    polyline = [{ x: x1, y: y1 }, ...waypoints, { x: x2, y: y2 }];
    if (routing === "curved") {
      shaft = buildCatmullRomPath(polyline);
    } else if (roughness > 0) {
      const segs: string[] = [];
      for (let i = 0; i < polyline.length - 1; i++) {
        segs.push(
          buildRoughLinePath(
            polyline[i].x,
            polyline[i].y,
            polyline[i + 1].x,
            polyline[i + 1].y,
            seed + i * 17,
            roughness,
          ),
        );
      }
      shaft = segs.join(" ");
    } else {
      shaft = [
        `M ${polyline[0].x} ${polyline[0].y}`,
        ...polyline.slice(1).map((p) => `L ${p.x} ${p.y}`),
      ].join(" ");
    }

    startAngle = Math.atan2(
      polyline[0].y - polyline[1].y,
      polyline[0].x - polyline[1].x,
    );
    const last = polyline.length - 1;
    endAngle = Math.atan2(
      polyline[last].y - polyline[last - 1].y,
      polyline[last].x - polyline[last - 1].x,
    );

    const midIdx = Math.floor(polyline.length / 2);
    if (polyline.length % 2 === 1) {
      midX = polyline[midIdx].x;
      midY = polyline[midIdx].y;
    } else {
      midX = (polyline[midIdx - 1].x + polyline[midIdx].x) / 2;
      midY = (polyline[midIdx - 1].y + polyline[midIdx].y) / 2;
    }
    bendHandle = {
      x: waypoints[0].x,
      y: waypoints[0].y,
      kind: routing === "curved" ? "curved" : "straight",
    };
  } else if (routing === "curved" && dist > 4) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const nx = -dy / dist;
    const ny = dx / dist;
    // User-dragged curveOffset directly sets quadratic apex displacement
    const effectiveOffset =
      curveOffset !== null && curveOffset !== undefined
        ? curveOffset
        : Math.min(34, dist * 0.14);
    const cx = mx + nx * effectiveOffset * 2;
    const cy = my + ny * effectiveOffset * 2;
    shaft = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
    startAngle = Math.atan2(y1 - cy, x1 - cx);
    endAngle = Math.atan2(y2 - cy, x2 - cx);
    midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    polyline = [
      { x: x1, y: y1 },
      { x: midX, y: midY },
      { x: x2, y: y2 },
    ];
    bendHandle = { x: midX, y: midY, kind: "curved" };
  } else if (routing === "elbow" && dist > 4) {
    const ortho = routeOrthogonalElbow(
      x1,
      y1,
      x2,
      y2,
      startSide,
      endSide,
      elbowOffset,
    );
    polyline = ortho.points;
    if (roughness > 0) {
      const segs: string[] = [];
      for (let i = 0; i < polyline.length - 1; i++) {
        segs.push(
          buildRoughLinePath(
            polyline[i].x,
            polyline[i].y,
            polyline[i + 1].x,
            polyline[i + 1].y,
            seed + i * 17,
            roughness,
          ),
        );
      }
      shaft = segs.join(" ");
    } else {
      shaft = buildRoundedOrthoPath(polyline, 9);
    }

    if (polyline.length >= 2) {
      startAngle = Math.atan2(
        polyline[0].y - polyline[1].y,
        polyline[0].x - polyline[1].x,
      );
      const last = polyline.length - 1;
      endAngle = Math.atan2(
        polyline[last].y - polyline[last - 1].y,
        polyline[last].x - polyline[last - 1].x,
      );
    }
    midX = ortho.bridgeMid.x;
    midY = ortho.bridgeMid.y;
    bendHandle = {
      x: midX,
      y: midY,
      kind: "elbow",
      axis: ortho.bridgeAxis,
    };
  } else {
    shaft =
      roughness > 0 && dist > 4
        ? buildRoughLinePath(x1, y1, x2, y2, seed, roughness)
        : `M ${x1} ${y1} L ${x2} ${y2}`;
    bendHandle = { x: midX, y: midY, kind: "straight" };
  }

  const segmentMidpoints: Array<{ x: number; y: number; insertIndex: number }> = [];
  if (routing !== "elbow" && waypoints.length > 0) {
    for (let i = 0; i < polyline.length - 1; i++) {
      const sx = (polyline[i].x + polyline[i + 1].x) / 2;
      const sy = (polyline[i].y + polyline[i + 1].y) / 2;
      if (Math.hypot(polyline[i + 1].x - polyline[i].x, polyline[i + 1].y - polyline[i].y) >= 36) {
        segmentMidpoints.push({ x: sx, y: sy, insertIndex: i });
      }
    }
  }

  const parts = [shaft];
  const sMark = buildArrowHeadMarkup(x1, y1, startAngle, startHead);
  const eMark = buildArrowHeadMarkup(x2, y2, endAngle, endHead);
  if (sMark) parts.push(sMark);
  if (eMark) parts.push(eMark);

  return {
    path: parts.join(" "),
    midX,
    midY,
    polyline,
    bendHandle,
    segmentMidpoints,
  };
}

export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function distanceToPolyline(
  px: number,
  py: number,
  pts: ConnectorPoint[],
): number {
  if (pts.length === 0) return Infinity;
  if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y);
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distanceToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (d < best) best = d;
  }
  return best;
}

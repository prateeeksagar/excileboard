import { nanoid } from "nanoid";

export interface ExcalidrawBinaryFile {
  mimeType: string;
  id: string;
  dataURL: string;
  created: number;
}

export interface ExcalidrawDocumentV2 {
  type: "excalidraw";
  version: 2;
  source: string;
  elements: Record<string, unknown>[];
  appState: {
    viewBackgroundColor: string;
    gridSize?: number;
    name?: string;
  };
  files: Record<string, ExcalidrawBinaryFile>;
}

function mapStrokeStyleToExcalidraw(style: unknown): "solid" | "dashed" | "dotted" {
  if (style === "dashed" || style === "dotted") return style;
  return "solid";
}

function mapFillStyleToExcalidraw(style: unknown): "hachure" | "cross-hatch" | "solid" | "zigzag" | "dots" {
  if (
    style === "hachure" ||
    style === "cross-hatch" ||
    style === "solid" ||
    style === "zigzag" ||
    style === "dots"
  ) {
    return style;
  }
  return "solid";
}

function mapFontFamilyToExcalidraw(family: unknown): number {
  const s = String(family ?? "").toLowerCase();
  if (s.includes("mono")) return 3;
  if (s.includes("caveat") || s.includes("gochi") || s.includes("virgil")) return 1;
  return 2;
}

function mapExcalidrawFontFamily(num: unknown): string {
  if (num === 3) return "JetBrains Mono";
  if (num === 1) return "Caveat";
  if (num === 4) return "Instrument Serif";
  return "Inter Variable";
}

function parseSvgDrawToPoints(pathData: string, originX: number, originY: number): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const nums = pathData.match(/-?\d+(\.\d+)?/g);
  if (!nums) return [[0, 0, 0.5]];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([Number(nums[i]) - originX, Number(nums[i + 1]) - originY, 0.5]);
  }
  return pts.length > 0 ? pts : [[0, 0, 0.5]];
}

export function toExcalidrawDocument(
  name: string,
  backgroundColor: string,
  gridSize: number,
  serializedElements: Record<string, unknown>[],
): ExcalidrawDocumentV2 {
  const exElements: Record<string, unknown>[] = [];
  const files: Record<string, ExcalidrawBinaryFile> = {};
  const now = Date.now();

  for (const el of serializedElements) {
    const type = String(el.type ?? "rectangle");
    const id = typeof el.id === "string" ? el.id : nanoid();
    const x = Number(el.x ?? 0);
    const y = Number(el.y ?? 0);
    const width = Math.max(2, Number(el.width ?? 100));
    const height = Math.max(2, Number(el.height ?? 100));
    const opacityNum = typeof el.opacity === "number" ? Math.round(el.opacity * 100) : 100;
    const baseCommon: Record<string, unknown> = {
      id,
      x,
      y,
      width,
      height,
      angle: (Number(el.angle ?? 0) * Math.PI) / 180,
      strokeColor: el.strokeColor ?? "#1e1e1e",
      backgroundColor: el.fillColor ?? "transparent",
      fillStyle: mapFillStyleToExcalidraw(el.fillStyle),
      strokeWidth: Number(el.strokeWidth ?? 2),
      strokeStyle: mapStrokeStyleToExcalidraw(el.strokeStyle),
      roughness: el.roughness ?? 1,
      opacity: opacityNum,
      groupIds: Array.isArray(el.groupIds) ? el.groupIds : [],
      frameId: null,
      roundness: Number(el.cornorRadius ?? 0) > 0 ? { type: 3, value: Number(el.cornorRadius) } : null,
      seed: Number(el.seed ?? 1),
      version: 1,
      versionNonce: Number(el.seed ?? 1),
      isDeleted: false,
      boundElements: null,
      updated: now,
      link: typeof el.link === "string" && el.link ? el.link : null,
      locked: Boolean(el.locked),
    };

    const labelStr = typeof el.label === "string" ? el.label.trim() : "";

    if (type === "circle") {
      exElements.push({ ...baseCommon, type: "ellipse" });
    } else if (type === "rectangle" || type === "diamond" || type === "frame") {
      exElements.push({
        ...baseCommon,
        type,
        name: type === "frame" ? (el.label || "Frame") : undefined,
      });
    } else if (type === "text") {
      const txt = String(el.text ?? "");
      const fs = Number(el.fontSize ?? 18);
      exElements.push({
        ...baseCommon,
        type: "text",
        text: txt,
        originalText: txt,
        fontSize: fs,
        fontFamily: mapFontFamilyToExcalidraw(el.fontFamily),
        textAlign: el.textAlign ?? "left",
        verticalAlign: el.verticalAlign ?? "top",
        lineHeight: 1.25,
        containerId: null,
      });
    } else if (type === "line" || type === "arrow") {
      const x1 = Number(el.x1 ?? x);
      const y1 = Number(el.y1 ?? y);
      const x2 = Number(el.x2 ?? x + width);
      const y2 = Number(el.y2 ?? y + height);
      const waypoints = Array.isArray(el.waypoints)
        ? (el.waypoints as Array<{ x: number; y: number }>)
        : [];
      const absPts = [{ x: x1, y: y1 }, ...waypoints, { x: x2, y: y2 }];
      const points = absPts.map((pt) => [pt.x - x1, pt.y - y1]);
      exElements.push({
        ...baseCommon,
        type,
        x: x1,
        y: y1,
        points,
        startBinding: el.startBindingId
          ? { elementId: el.startBindingId, focus: 0, gap: 4 }
          : null,
        endBinding: el.endBindingId
          ? { elementId: el.endBindingId, focus: 0, gap: 4 }
          : null,
        startArrowhead: type === "arrow" ? (el.startArrowhead ?? null) : null,
        endArrowhead: type === "arrow" ? (el.endArrowhead ?? "arrow") : null,
        elbowed: el.routing === "elbow",
      });
    } else if (type === "draw") {
      const points = parseSvgDrawToPoints(String(el.pathData ?? ""), x, y);
      exElements.push({
        ...baseCommon,
        type: "freedraw",
        points,
        pressures: [],
        simulatePressure: true,
        customData: el.isHighlighter ? { excileboardHighlighter: true } : undefined,
      });
    } else if (type === "image") {
      const src = typeof el.src === "string" ? el.src : "";
      const fileId = `file-${id}`;
      if (src) {
        const mimeMatch = src.match(/^data:([^;]+);/);
        files[fileId] = {
          id: fileId,
          mimeType: mimeMatch?.[1] || "image/png",
          dataURL: src,
          created: now,
        };
      }
      exElements.push({
        ...baseCommon,
        type: "image",
        fileId,
        status: "saved",
        scale: [el.flipX ? -1 : 1, el.flipY ? -1 : 1],
      });
    } else if (type === "sticky") {
      const txt = String(el.text ?? "");
      exElements.push({
        ...baseCommon,
        type: "rectangle",
        customData: { excileboardType: "sticky", text: txt, fontSize: el.fontSize ?? 16 },
      });
      if (txt) {
        exElements.push({
          ...baseCommon,
          id: `${id}-label`,
          type: "text",
          x: x + 12,
          y: y + 12,
          width: Math.max(20, width - 24),
          height: Math.max(20, height - 24),
          text: txt,
          originalText: txt,
          fontSize: Number(el.fontSize ?? 16),
          fontFamily: mapFontFamilyToExcalidraw(el.fontFamily),
          textAlign: "left",
          verticalAlign: "top",
          containerId: id,
          lineHeight: 1.25,
        });
      }
    } else if (type === "table") {
      exElements.push({
        ...baseCommon,
        type: "rectangle",
        customData: {
          excileboardType: "table",
          rows: el.rows,
          cols: el.cols,
          cells: el.cells,
          headerRow: el.headerRow,
        },
      });
    }

    if (
      labelStr &&
      (type === "rectangle" || type === "circle" || type === "diamond" || type === "arrow")
    ) {
      exElements.push({
        ...baseCommon,
        id: `${id}-label`,
        type: "text",
        x: x + 10,
        y: y + height / 2 - 12,
        width: Math.max(40, width - 20),
        height: 24,
        text: labelStr,
        originalText: labelStr,
        fontSize: Number(el.fontSize ?? 16),
        fontFamily: mapFontFamilyToExcalidraw(el.fontFamily),
        textAlign: el.textAlign ?? "center",
        verticalAlign: "middle",
        containerId: id,
        lineHeight: 1.25,
      });
    }
  }

  return {
    type: "excalidraw",
    version: 2,
    source: "https://excileboard.local",
    elements: exElements,
    appState: {
      viewBackgroundColor: backgroundColor || "#fcfaf7",
      gridSize: gridSize || 20,
      name,
    },
    files,
  };
}

export function fromExcalidrawDocument(parsed: Record<string, unknown>): {
  name: string;
  backgroundColor: string;
  elements: Record<string, unknown>[];
} {
  const rawElements = Array.isArray(parsed.elements)
    ? parsed.elements.filter(
        (x): x is Record<string, unknown> => Boolean(x && typeof x === "object" && (x as Record<string, unknown>).isDeleted !== true),
      )
    : [];
  const files =
    parsed.files && typeof parsed.files === "object"
      ? (parsed.files as Record<string, ExcalidrawBinaryFile>)
      : {};
  const appState =
    parsed.appState && typeof parsed.appState === "object"
      ? (parsed.appState as Record<string, unknown>)
      : {};

  // Index bound text containers so they become native ExcileBoard shape labels or sticky text
  const containerLabels = new Map<string, string>();
  const boundTextIds = new Set<string>();
  for (const el of rawElements) {
    if (el.type === "text" && typeof el.containerId === "string" && el.containerId) {
      const str = String(el.text ?? el.originalText ?? "");
      containerLabels.set(el.containerId, str);
      if (typeof el.id === "string") boundTextIds.add(el.id);
    }
  }

  const out: Record<string, unknown>[] = [];
  for (const el of rawElements) {
    const id = typeof el.id === "string" ? el.id : nanoid();
    if (boundTextIds.has(id)) continue;

    const custom =
      el.customData && typeof el.customData === "object"
        ? (el.customData as Record<string, unknown>)
        : null;
    const rawType = String(el.type ?? "");
    const x = Number(el.x ?? 0);
    const y = Number(el.y ?? 0);
    const width = Math.max(4, Number(el.width ?? 100));
    const height = Math.max(4, Number(el.height ?? 100));
    const angleDeg = el.angle ? (Number(el.angle) * 180) / Math.PI : 0;
    const opacityRaw = typeof el.opacity === "number" ? el.opacity : 100;
    const opacity = opacityRaw > 1 ? Math.max(0, Math.min(1, opacityRaw / 100)) : opacityRaw;

    const common: Record<string, unknown> = {
      id,
      x,
      y,
      width,
      height,
      angle: angleDeg,
      strokeColor: typeof el.strokeColor === "string" ? el.strokeColor : "#1e1e1e",
      fillColor:
        typeof el.backgroundColor === "string"
          ? el.backgroundColor
          : typeof el.fillColor === "string"
            ? el.fillColor
            : "transparent",
      fillStyle: mapFillStyleToExcalidraw(el.fillStyle),
      roughness: el.roughness === 0 || el.roughness === 2 ? el.roughness : 1,
      strokeWidth: Number(el.strokeWidth ?? 2),
      strokeStyle: mapStrokeStyleToExcalidraw(el.strokeStyle),
      opacity,
      seed: Number(el.seed ?? 1),
      locked: Boolean(el.locked),
      link: typeof el.link === "string" ? el.link : "",
      groupIds: Array.isArray(el.groupIds) ? el.groupIds : [],
    };

    if (custom?.excileboardType === "sticky") {
      out.push({
        ...common,
        type: "sticky",
        text: typeof custom.text === "string" ? custom.text : (containerLabels.get(id) ?? ""),
        fontSize: Number(custom.fontSize ?? 16),
      });
      continue;
    }

    if (custom?.excileboardType === "table") {
      out.push({
        ...common,
        type: "table",
        rows: Number(custom.rows ?? 3),
        cols: Number(custom.cols ?? 3),
        cells: Array.isArray(custom.cells) ? custom.cells : [],
        headerRow: custom.headerRow !== false,
      });
      continue;
    }

    if (rawType === "ellipse" || rawType === "rectangle" || rawType === "diamond") {
      out.push({
        ...common,
        type: rawType === "ellipse" ? "circle" : rawType,
        cornorRadius:
          el.roundness && typeof el.roundness === "object"
            ? Number((el.roundness as Record<string, unknown>).value ?? 10)
            : Number(el.cornorRadius ?? 0),
        label: containerLabels.get(id) ?? "",
      });
    } else if (rawType === "frame") {
      out.push({
        ...common,
        type: "frame",
        label: typeof el.name === "string" ? el.name : "Frame",
      });
    } else if (rawType === "text") {
      out.push({
        ...common,
        type: "text",
        text: String(el.text ?? el.originalText ?? ""),
        fontSize: Number(el.fontSize ?? 18),
        fontFamily: mapExcalidrawFontFamily(el.fontFamily),
        textAlign: el.textAlign ?? "left",
      });
    } else if (rawType === "line" || rawType === "arrow") {
      const pts = Array.isArray(el.points) ? (el.points as Array<[number, number]>) : [[0, 0], [width, height]];
      const startPt = pts[0] ?? [0, 0];
      const endPt = pts[pts.length - 1] ?? [width, height];
      const waypoints = pts.slice(1, -1).map(([px, py]) => ({
        x: x + Number(px ?? 0),
        y: y + Number(py ?? 0),
      }));
      const sb = el.startBinding as { elementId?: string } | null;
      const eb = el.endBinding as { elementId?: string } | null;
      out.push({
        ...common,
        type: rawType,
        x1: x + Number(startPt[0] ?? 0),
        y1: y + Number(startPt[1] ?? 0),
        x2: x + Number(endPt[0] ?? 0),
        y2: y + Number(endPt[1] ?? 0),
        waypoints,
        startBindingId: sb?.elementId ?? null,
        endBindingId: eb?.elementId ?? null,
        startArrowhead:
          rawType === "arrow" && typeof el.startArrowhead === "string"
            ? el.startArrowhead
            : "none",
        endArrowhead:
          rawType === "arrow"
            ? typeof el.endArrowhead === "string"
              ? el.endArrowhead
              : el.endArrowhead === null
                ? "none"
                : "arrow"
            : "none",
        routing: el.elbowed ? "elbow" : "straight",
        label: containerLabels.get(id) ?? "",
      });
    } else if (rawType === "freedraw") {
      const pts = Array.isArray(el.points) ? (el.points as Array<[number, number]>) : [];
      if (pts.length === 0) continue;
      const pathData = pts
        .map(([px, py], i) => `${i === 0 ? "M" : "L"} ${x + Number(px)} ${y + Number(py)}`)
        .join(" ");
      out.push({
        ...common,
        type: "draw",
        pathData,
        scaleX: 1,
        scaleY: 1,
        isHighlighter: Boolean(custom?.excileboardHighlighter),
      });
    } else if (rawType === "image") {
      const fileId = typeof el.fileId === "string" ? el.fileId : "";
      const fileRec = fileId ? files[fileId] : undefined;
      if (!fileRec?.dataURL) continue;
      out.push({
        ...common,
        type: "image",
        src: fileRec.dataURL,
      });
    }
  }

  return {
    name:
      typeof appState.name === "string" && appState.name.trim()
        ? appState.name.trim()
        : "Imported Excalidraw",
    backgroundColor:
      typeof appState.viewBackgroundColor === "string"
        ? appState.viewBackgroundColor
        : "#fcfaf7",
    elements: out,
  };
}

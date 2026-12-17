import { ElementFactoryManager } from "../elements/managers/ElementFactoryManager";
import type { BaseElementManager } from "../elements/managers/BaseElementManager";
import type { ArrowElementManager } from "../elements/managers/ArrowElementManager";
import type { ArrowHeadType } from "../types/element";

export type DiagramNodeShape = "rectangle" | "diamond" | "circle";

interface ParsedNode {
  key: string;
  label: string;
  shape: DiagramNodeShape;
  cornorRadius?: number;
  subgraph?: string;
}

interface ParsedEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  arrowhead: ArrowHeadType;
}

export interface MermaidParseResult {
  elements: BaseElementManager[];
  nodeCount: number;
  edgeCount: number;
  mode: "flowchart" | "outline";
  direction: "TD" | "LR";
}

function parseNodeToken(rawToken: string): ParsedNode {
  const token = rawToken.trim();
  const patterns: Array<{
    regex: RegExp;
    shape: DiagramNodeShape;
    cornorRadius?: number;
  }> = [
    { regex: /^([A-Za-z0-9_.-]+)\(\((.+)\)\)$/, shape: "circle" },
    { regex: /^([A-Za-z0-9_.-]+)\(\[(.+)\]\)$/, shape: "rectangle", cornorRadius: 28 },
    { regex: /^([A-Za-z0-9_.-]+)\[\((.+)\)\]$/, shape: "circle" },
    { regex: /^([A-Za-z0-9_.-]+)\{(.+)\}$/, shape: "diamond" },
    { regex: /^([A-Za-z0-9_.-]+)\((.+)\)$/, shape: "rectangle", cornorRadius: 16 },
    { regex: /^([A-Za-z0-9_.-]+)\[(.+)\]$/, shape: "rectangle", cornorRadius: 8 },
  ];

  for (const pat of patterns) {
    const m = token.match(pat.regex);
    if (m) {
      return {
        key: m[1],
        label: m[2].replace(/^["']|["']$/g, "").trim(),
        shape: pat.shape,
        cornorRadius: pat.cornorRadius,
      };
    }
  }

  return {
    key: token,
    label: token,
    shape: "rectangle",
    cornorRadius: 8,
  };
}

function splitChainedEdgeLine(line: string): Array<{ left: string; right: string; label?: string; dashed: boolean; arrow: boolean }> {
  // Matches --> , -.-> , ==> , --- with optional |label| or -- label -->
  const edgeTokenRegex = /\s+(?:--\s*([^->]+?)\s*-->|(-->|-\.->|==>|---)\s*(?:\|([^|]+)\|)?)\s+/;
  const parts: Array<{ left: string; right: string; label?: string; dashed: boolean; arrow: boolean }> = [];

  let remaining = line;
  let guard = 0;
  while (guard++ < 12) {
    const match = remaining.match(edgeTokenRegex);
    if (!match || match.index === undefined) break;

    const leftPart = remaining.slice(0, match.index).trim();
    const afterStart = match.index + match[0].length;
    const rightRest = remaining.slice(afterStart).trim();

    // Check if rightRest has another edge later on
    const nextMatch = rightRest.match(edgeTokenRegex);
    const rightPart =
      nextMatch && nextMatch.index !== undefined
        ? rightRest.slice(0, nextMatch.index).trim()
        : rightRest;

    const op = match[2] || "-->";
    const inlineLabel = (match[1] || match[3] || "").trim() || undefined;
    parts.push({
      left: leftPart,
      right: rightPart,
      label: inlineLabel,
      dashed: op === "-.->",
      arrow: op !== "---",
    });

    if (!nextMatch || nextMatch.index === undefined) break;
    remaining = rightRest;
  }

  return parts;
}

function parseOutline(source: string): {
  nodes: Map<string, ParsedNode>;
  edges: ParsedEdge[];
  direction: "TD" | "LR";
} {
  const lines = source
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith("#"));
  const nodes = new Map<string, ParsedNode>();
  const edges: ParsedEdge[] = [];
  const stack: Array<{ indent: number; key: string }> = [];

  lines.forEach((raw, idx) => {
    const indentMatch = raw.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    const cleaned = raw.trim().replace(/^[-*•\d.)]+\s+/, "");
    if (!cleaned) return;
    const key = `o_${idx}`;
    const isDecision = cleaned.endsWith("?");
    nodes.set(key, {
      key,
      label: cleaned,
      shape: isDecision ? "diamond" : "rectangle",
      cornorRadius: idx === 0 ? 20 : 10,
    });

    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    if (stack.length > 0) {
      edges.push({
        from: stack[stack.length - 1].key,
        to: key,
        arrowhead: "arrow",
      });
    }
    stack.push({ indent, key });
  });

  return { nodes, edges, direction: "LR" };
}

function layoutAndMaterialize(
  nodesMap: Map<string, ParsedNode>,
  edges: ParsedEdge[],
  direction: "TD" | "LR",
  subgraphs: Map<string, string[]>,
  mode: "flowchart" | "outline",
  center: { x: number; y: number },
): MermaidParseResult {
  const keys = Array.from(nodesMap.keys());
  if (keys.length === 0) {
    return { elements: [], nodeCount: 0, edgeCount: 0, mode, direction };
  }

  // Topological level assignment via Longest Path / BFS avoiding cycles
  const level = new Map<string, number>();
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const k of keys) {
    level.set(k, 0);
    inDegree.set(k, 0);
    outgoing.set(k, []);
  }
  for (const e of edges) {
    outgoing.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const queue = keys.filter((k) => (inDegree.get(k) ?? 0) === 0);
  if (queue.length === 0) queue.push(keys[0]);

  const visited = new Set<string>();
  while (queue.length > 0) {
    const curr = queue.shift()!;
    visited.add(curr);
    const currLvl = level.get(curr) ?? 0;
    for (const next of outgoing.get(curr) ?? []) {
      if ((level.get(next) ?? 0) < currLvl + 1 && currLvl < 24) {
        level.set(next, currLvl + 1);
      }
      if (!visited.has(next)) {
        queue.push(next);
      }
    }
  }

  // Group nodes per layer
  const layers = new Map<number, ParsedNode[]>();
  for (const k of keys) {
    const lvl = level.get(k) ?? 0;
    if (!layers.has(lvl)) layers.set(lvl, []);
    layers.get(lvl)!.push(nodesMap.get(k)!);
  }

  const nodeW = 165;
  const nodeH = 70;
  const gapMain = direction === "TD" ? 130 : 230;
  const gapCross = direction === "TD" ? 210 : 120;

  const nodePalette: Array<{ stroke: string; fill: string }> = [
    { stroke: "#1d4ed8", fill: "#dbeafe" },
    { stroke: "#0f766e", fill: "#ccfbf1" },
    { stroke: "#b45309", fill: "#fef3c7" },
    { stroke: "#6d28d9", fill: "#ede9fe" },
  ];

  const createdNodes = new Map<string, BaseElementManager>();
  const elements: BaseElementManager[] = [];

  const sortedLayers = Array.from(layers.keys()).sort((a, b) => a - b);
  const coords = new Map<string, { x: number; y: number; w: number; h: number }>();

  for (const lvl of sortedLayers) {
    const group = layers.get(lvl)!;
    const totalCross = (group.length - 1) * gapCross;
    group.forEach((node, idx) => {
      const w = node.shape === "diamond" ? 150 : nodeW;
      const h = node.shape === "diamond" ? 102 : node.shape === "circle" ? 96 : nodeH;
      const crossPos = idx * gapCross - totalCross / 2;
      const mainPos = lvl * gapMain;
      const x = direction === "TD" ? crossPos - w / 2 : mainPos;
      const y = direction === "TD" ? mainPos : crossPos - h / 2;
      coords.set(node.key, { x, y, w, h });
    });
  }

  // Center entire diagram around viewport center
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of coords.values()) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.w);
    maxY = Math.max(maxY, c.y + c.h);
  }
  const offsetX = center.x - (minX + maxX) / 2;
  const offsetY = center.y - (minY + maxY) / 2;

  // Create subgraph frames behind nodes
  for (const [title, memberKeys] of subgraphs.entries()) {
    let fx1 = Infinity;
    let fy1 = Infinity;
    let fx2 = -Infinity;
    let fy2 = -Infinity;
    for (const k of memberKeys) {
      const c = coords.get(k);
      if (!c) continue;
      fx1 = Math.min(fx1, c.x + offsetX);
      fy1 = Math.min(fy1, c.y + offsetY);
      fx2 = Math.max(fx2, c.x + c.w + offsetX);
      fy2 = Math.max(fy2, c.y + c.h + offsetY);
    }
    if (Number.isFinite(fx1)) {
      const frame = ElementFactoryManager.create(
        "frame",
        fx1 - 28,
        fy1 - 46,
        fx2 - fx1 + 56,
        fy2 - fy1 + 74,
        {
          strokeColor: "#64748b",
          fillColor: "transparent",
          strokeStyle: "dashed",
          strokeWidth: 2,
        },
      );
      frame.update({ label: title } as Partial<BaseElementManager>);
      elements.push(frame);
    }
  }

  keys.forEach((key, idx) => {
    const node = nodesMap.get(key)!;
    const c = coords.get(key)!;
    const theme = nodePalette[idx % nodePalette.length];
    const el = ElementFactoryManager.create(
      node.shape,
      c.x + offsetX,
      c.y + offsetY,
      c.w,
      c.h,
      {
        strokeColor: theme.stroke,
        fillColor: theme.fill,
        fillStyle: "solid",
        roughness: 1,
        strokeWidth: 2,
        cornorRadius: node.cornorRadius ?? 8,
        fontSize: 15,
      },
    );
    el.update({ label: node.label } as Partial<BaseElementManager>);
    createdNodes.set(key, el);
    elements.push(el);
  });

  for (const edge of edges) {
    const fromEl = createdNodes.get(edge.from);
    const toEl = createdNodes.get(edge.to);
    if (!fromEl || !toEl) continue;

    const fb = fromEl.getBounds();
    const tb = toEl.getBounds();
    const sx = fb.x + fb.width / 2;
    const sy = fb.y + fb.height / 2;
    const ex = tb.x + tb.width / 2;
    const ey = tb.y + tb.height / 2;

    const arrow = ElementFactoryManager.create(
      "arrow",
      sx,
      sy,
      Math.max(1, ex - sx),
      Math.max(1, ey - sy),
      {
        strokeColor: "#334155",
        strokeWidth: 2,
        strokeStyle: edge.dashed ? "dashed" : "solid",
        roughness: 1,
      },
    ) as ArrowElementManager;
    arrow.setEndpoints(sx, sy, ex, ey);
    arrow.setStartBinding(fromEl.id);
    arrow.setEndBinding(toEl.id);
    arrow.update({
      endArrowhead: edge.arrowhead,
      label: edge.label ?? "",
    } as Partial<ArrowElementManager>);
    elements.push(arrow);
  }

  return {
    elements,
    nodeCount: createdNodes.size,
    edgeCount: edges.length,
    mode,
    direction,
  };
}

export function parseDiagramInput(
  input: string,
  center: { x: number; y: number } = { x: 400, y: 300 },
): MermaidParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { elements: [], nodeCount: 0, edgeCount: 0, mode: "flowchart", direction: "TD" };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("%%"));

  const header = lines[0]?.toLowerCase() ?? "";
  const isMermaid = /^(flowchart|graph)\b/.test(header);

  if (!isMermaid) {
    const outline = parseOutline(trimmed);
    return layoutAndMaterialize(
      outline.nodes,
      outline.edges,
      outline.direction,
      new Map(),
      "outline",
      center,
    );
  }

  const direction: "TD" | "LR" = /\b(lr|rl)\b/i.test(lines[0]) ? "LR" : "TD";
  const nodesMap = new Map<string, ParsedNode>();
  const edges: ParsedEdge[] = [];
  const subgraphs = new Map<string, string[]>();
  let activeSubgraph: string | null = null;

  const upsertNode = (parsed: ParsedNode) => {
    const prev = nodesMap.get(parsed.key);
    if (!prev) {
      nodesMap.set(parsed.key, {
        ...parsed,
        subgraph: activeSubgraph ?? undefined,
      });
    } else if (parsed.label !== parsed.key) {
      nodesMap.set(parsed.key, {
        ...prev,
        ...parsed,
        subgraph: prev.subgraph ?? activeSubgraph ?? undefined,
      });
    }
    if (activeSubgraph) {
      const list = subgraphs.get(activeSubgraph) ?? [];
      if (!list.includes(parsed.key)) list.push(parsed.key);
      subgraphs.set(activeSubgraph, list);
    }
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const subMatch = line.match(/^subgraph\s+(.+)$/i);
    if (subMatch) {
      activeSubgraph = subMatch[1].replace(/^["']|["']$/g, "").trim();
      if (!subgraphs.has(activeSubgraph)) subgraphs.set(activeSubgraph, []);
      continue;
    }
    if (/^end$/i.test(line)) {
      activeSubgraph = null;
      continue;
    }
    if (/^(classDef|class|style|linkStyle|click)\b/i.test(line)) continue;

    const segments = splitChainedEdgeLine(line);
    if (segments.length > 0) {
      for (const seg of segments) {
        const leftNode = parseNodeToken(seg.left);
        const rightNode = parseNodeToken(seg.right);
        upsertNode(leftNode);
        upsertNode(rightNode);
        edges.push({
          from: leftNode.key,
          to: rightNode.key,
          label: seg.label,
          dashed: seg.dashed,
          arrowhead: seg.arrow ? "arrow" : "none",
        });
      }
      continue;
    }

    const standalone = parseNodeToken(line);
    if (standalone.key) upsertNode(standalone);
  }

  return layoutAndMaterialize(
    nodesMap,
    edges,
    direction,
    subgraphs,
    "flowchart",
    center,
  );
}

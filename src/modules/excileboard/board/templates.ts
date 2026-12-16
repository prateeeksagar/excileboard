import { nanoid } from "nanoid";

export interface BoardTemplate {
  id: string;
  name: string;
  description: string;
  accent: string;
  backgroundColor: string;
  buildElements: () => Record<string, unknown>[];
}

function rect(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  fillColor: string,
  cornorRadius = 10,
  id = nanoid(),
) {
  return {
    type: "rectangle",
    id,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor,
    fillColor,
    strokeWidth: 2,
    strokeStyle: "solid",
    opacity: 1,
    cornorRadius,
    fontFamily: "Excalifont, sans-serif",
    fontSize: 20,
    textAlign: "left",
    locked: false,
  };
}

function diamond(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  fillColor: string,
  id = nanoid(),
) {
  return {
    type: "diamond",
    id,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor,
    fillColor,
    strokeWidth: 2,
    strokeStyle: "solid",
    opacity: 1,
    cornorRadius: 8,
    fontFamily: "Excalifont, sans-serif",
    fontSize: 20,
    textAlign: "left",
    locked: false,
  };
}

function circle(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeColor: string,
  fillColor: string,
  id = nanoid(),
) {
  return {
    type: "circle",
    id,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor,
    fillColor,
    strokeWidth: 2,
    strokeStyle: "solid",
    opacity: 1,
    cornorRadius: 0,
    fontFamily: "Excalifont, sans-serif",
    fontSize: 20,
    textAlign: "left",
    locked: false,
  };
}

function text(
  x: number,
  y: number,
  content: string,
  fontSize = 20,
  strokeColor = "#1e1e1e",
) {
  return {
    type: "text",
    id: nanoid(),
    x,
    y,
    width: Math.max(content.length * (fontSize * 0.62), 60),
    height: fontSize * 1.4,
    angle: 0,
    strokeColor,
    fillColor: "transparent",
    strokeWidth: 2,
    strokeStyle: "solid",
    opacity: 1,
    cornorRadius: 0,
    fontFamily: "Excalifont, sans-serif",
    fontSize,
    textAlign: "left",
    text: content,
    isEditing: false,
    autoWidth: true,
    locked: false,
  };
}

function sticky(
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: string,
  content: string,
  fontSize = 20,
) {
  return {
    type: "sticky",
    id: nanoid(),
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: "#1e1e1e",
    fillColor,
    strokeWidth: 2,
    strokeStyle: "solid",
    opacity: 1,
    cornorRadius: 12,
    fontFamily: "Excalifont, sans-serif",
    fontSize,
    textAlign: "left",
    text: content,
    isEditing: false,
    locked: false,
  };
}

function arrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  startBindingId: string | null = null,
  endBindingId: string | null = null,
  strokeColor = "#1e1e1e",
  strokeStyle: "solid" | "dashed" = "solid",
) {
  return {
    type: "arrow",
    id: nanoid(),
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
    angle: 0,
    strokeColor,
    fillColor: "transparent",
    strokeWidth: 2,
    strokeStyle,
    opacity: 1,
    cornorRadius: 0,
    fontFamily: "Excalifont, sans-serif",
    fontSize: 20,
    textAlign: "left",
    x1,
    y1,
    x2,
    y2,
    startBindingId,
    endBindingId,
    startArrowhead: "none",
    endArrowhead: "arrow",
    locked: false,
  };
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "architecture",
    name: "System Architecture",
    description: "Client, API Gateway, microservices, cache, and database flow",
    accent: "#1971c2",
    backgroundColor: "#fcfaf7",
    buildElements: () => {
      const client = rect(80, 220, 150, 80, "#1971c2", "#E5F0FF");
      const gateway = rect(310, 220, 160, 80, "#804DFF", "#EDE5FF");
      const auth = rect(560, 110, 170, 75, "#2f9e44", "#E5FFE5");
      const core = rect(560, 222, 170, 75, "#f08c00", "#FFF3E5");
      const queue = rect(560, 335, 170, 75, "#e03131", "#FFE5E5");
      const db = circle(820, 210, 130, 95, "#1971c2", "#E5FAFF");
      const cache = rect(820, 95, 130, 70, "#2f9e44", "#E5FFF8");

      return [
        text(80, 50, "System Architecture Blueprint", 28, "#1e1e1e"),
        client,
        text(108, 248, "Web Client", 20, "#1971c2"),
        gateway,
        text(332, 248, "API Gateway", 20, "#5B00FF"),
        auth,
        text(586, 136, "Auth Service", 20, "#2f9e44"),
        core,
        text(596, 248, "Core API", 20, "#f08c00"),
        queue,
        text(590, 360, "Event Queue", 20, "#e03131"),
        db,
        text(846, 246, "Postgres", 20, "#1971c2"),
        cache,
        text(856, 118, "Redis", 20, "#2f9e44"),
        arrow(230, 260, 310, 260, client.id, gateway.id, "#1e1e1e"),
        arrow(470, 245, 560, 148, gateway.id, auth.id, "#1e1e1e"),
        arrow(470, 260, 560, 260, gateway.id, core.id, "#1e1e1e"),
        arrow(470, 275, 560, 372, gateway.id, queue.id, "#1e1e1e", "dashed"),
        arrow(730, 260, 820, 258, core.id, db.id, "#1e1e1e"),
        arrow(730, 145, 820, 130, auth.id, cache.id, "#2f9e44", "dashed"),
      ];
    },
  },
  {
    id: "flowchart",
    name: "User Flowchart",
    description: "Decision diamonds, branches, and success states",
    accent: "#2f9e44",
    backgroundColor: "#fafafa",
    buildElements: () => {
      const start = circle(100, 210, 130, 72, "#2f9e44", "#E5FFE5");
      const input = rect(300, 206, 160, 80, "#1971c2", "#E5F0FF");
      const check = diamond(535, 180, 140, 130, "#f08c00", "#FFF7B3");
      const success = rect(760, 130, 160, 75, "#2f9e44", "#E5FFE5");
      const retry = rect(760, 275, 160, 75, "#e03131", "#FFE5E5");

      return [
        text(100, 65, "Onboarding Flow", 28, "#1e1e1e"),
        start,
        text(138, 234, "Start", 20, "#2f9e44"),
        input,
        text(322, 234, "Enter Details", 20, "#1971c2"),
        check,
        text(578, 233, "Valid?", 20, "#f08c00"),
        success,
        text(786, 156, "Dashboard", 20, "#2f9e44"),
        retry,
        text(788, 300, "Fix Errors", 20, "#e03131"),
        arrow(230, 246, 300, 246, start.id, input.id),
        arrow(460, 246, 535, 246, input.id, check.id),
        arrow(660, 218, 760, 168, check.id, success.id, "#2f9e44"),
        text(688, 162, "Yes", 16, "#2f9e44"),
        arrow(660, 274, 760, 312, check.id, retry.id, "#e03131"),
        text(692, 294, "No", 16, "#e03131"),
      ];
    },
  },
  {
    id: "retro",
    name: "Sprint Retro",
    description: "Three-column retrospective board with color-coded sticky notes",
    accent: "#f08c00",
    backgroundColor: "#fff9f0",
    buildElements: () => [
      text(80, 48, "Sprint Retrospective", 28, "#1e1e1e"),
      rect(80, 110, 250, 56, "#2f9e44", "#E5FFE5", 10),
      text(122, 126, "Went Well", 22, "#2f9e44"),
      rect(370, 110, 250, 56, "#e03131", "#FFE5E5", 10),
      text(412, 126, "To Improve", 22, "#e03131"),
      rect(660, 110, 250, 56, "#1971c2", "#E5F0FF", 10),
      text(698, 126, "Action Items", 22, "#1971c2"),
      sticky(90, 195, 225, 165, "#d8f5a2", "Fast CI builds and clean PR reviews this week!"),
      sticky(90, 380, 225, 165, "#d8f5a2", "Zero regressions in the canvas sync release."),
      sticky(380, 195, 225, 165, "#ffc9c9", "Need clearer acceptance criteria before sprint start."),
      sticky(380, 380, 225, 165, "#ffe8cc", "Mobile touch gestures feel a bit tight."),
      sticky(670, 195, 225, 165, "#a5d8ff", "Add automated E2E tests for undo/redo edge cases."),
      sticky(670, 380, 225, 165, "#fff3bf", "Schedule design polish review on Thursday."),
    ],
  },
  {
    id: "mindmap",
    name: "Mind Map",
    description: "Central topic radiating into connected ideas & branches",
    accent: "#804DFF",
    backgroundColor: "#f3f0ff",
    buildElements: () => {
      const center = rect(390, 230, 190, 84, "#5B00FF", "#EDE5FF", 18);
      const b1 = rect(110, 100, 175, 68, "#1971c2", "#E5F0FF", 12);
      const b2 = rect(110, 360, 175, 68, "#2f9e44", "#E5FFE5", 12);
      const b3 = rect(690, 100, 175, 68, "#f08c00", "#FFF3E5", 12);
      const b4 = rect(690, 360, 175, 68, "#e03131", "#FFE5E5", 12);

      return [
        center,
        text(422, 260, "Core Product", 22, "#5B00FF"),
        b1,
        text(146, 122, "User Growth", 20, "#1971c2"),
        b2,
        text(146, 382, "Performance", 20, "#2f9e44"),
        b3,
        text(728, 122, "Monetization", 20, "#f08c00"),
        b4,
        text(732, 382, "Reliability", 20, "#e03131"),
        arrow(390, 254, 285, 144, center.id, b1.id, "#1971c2"),
        arrow(390, 290, 285, 384, center.id, b2.id, "#2f9e44"),
        arrow(580, 254, 690, 144, center.id, b3.id, "#f08c00"),
        arrow(580, 290, 690, 384, center.id, b4.id, "#e03131"),
      ];
    },
  },
];

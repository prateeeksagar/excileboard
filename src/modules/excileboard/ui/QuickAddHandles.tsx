import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { ElementFactoryManager } from "../elements/managers/ElementFactoryManager";
import { ArrowElementManager } from "../elements/managers/ArrowElementManager";
import type { RectangleElementManager } from "../elements/managers/RectangleElementManager";
import type { DiamonElementManager } from "../elements/managers/DiamondElementManager";

type Direction = "top" | "right" | "bottom" | "left";

const QuickAddHandles = observer(function QuickAddHandles() {
  const { rootStore } = useRootStore();
  const {
    selectionManager,
    canvasManager,
    elementManager,
    styleManager,
    historyManager,
    themeManager,
  } = rootStore;

  if (
    !selectionManager.hasSelection ||
    canvasManager.isInteracting ||
    canvasManager.editingLabelId ||
    canvasManager.editingTableCell ||
    themeManager.zenMode
  ) {
    return null;
  }

  const selected = selectionManager.selectedElements;
  if (selected.length !== 1) return null;
  const source = selected[0];
  if (
    source.locked ||
    source.hidden ||
    (source.type !== "rectangle" &&
      source.type !== "circle" &&
      source.type !== "diamond")
  ) {
    return null;
  }

  void canvasManager.zoomManager.zoomPercentage;
  void canvasManager.panningManager.scrollX;
  void canvasManager.panningManager.scrollY;

  const rect = canvasManager.sceneBoundsToViewportRect(source.getBounds());
  if (rect.width < 20 || rect.height < 20) return null;

  const spawnConnected = (dir: Direction) => {
    const gap = 92;
    const w = Math.max(80, source.width);
    const h = Math.max(52, source.height);

    let nx: number;
    let ny: number;
    let sx: number;
    let sy: number;
    let ex: number;
    let ey: number;

    if (dir === "right") {
      nx = source.x + source.width + gap;
      ny = source.y + (source.height - h) / 2;
      sx = source.x + source.width;
      sy = source.y + source.height / 2;
      ex = nx;
      ey = ny + h / 2;
    } else if (dir === "left") {
      nx = source.x - gap - w;
      ny = source.y + (source.height - h) / 2;
      sx = source.x;
      sy = source.y + source.height / 2;
      ex = nx + w;
      ey = ny + h / 2;
    } else if (dir === "bottom") {
      nx = source.x + (source.width - w) / 2;
      ny = source.y + source.height + gap;
      sx = source.x + source.width / 2;
      sy = source.y + source.height;
      ex = nx + w / 2;
      ey = ny;
    } else {
      nx = source.x + (source.width - w) / 2;
      ny = source.y - gap - h;
      sx = source.x + source.width / 2;
      sy = source.y;
      ex = nx + w / 2;
      ey = ny + h;
    }

    const shapeType = source.type as "rectangle" | "circle" | "diamond";
    const nextNode = ElementFactoryManager.create(
      shapeType,
      nx,
      ny,
      w,
      h,
      {
        strokeColor: source.strokeColor,
        fillColor: source.fillColor,
        fillStyle: source.fillStyle,
        roughness: source.roughness,
        strokeWidth: source.strokeWidth,
        strokeStyle: source.strokeStyle,
        opacity: source.opacity,
        fontSize: source.fontSize,
        fontFamily: source.fontFamily,
        cornorRadius:
          shapeType === "rectangle" || shapeType === "diamond"
            ? (source as RectangleElementManager | DiamonElementManager).cornorRadius
            : undefined,
      },
    );

    const connector = ElementFactoryManager.create(
      "arrow",
      sx,
      sy,
      Math.max(1, ex - sx),
      Math.max(1, ey - sy),
      {
        strokeColor: source.strokeColor || styleManager.strokeColor,
        strokeWidth: source.strokeWidth || styleManager.strokeWidth,
        strokeStyle: styleManager.strokeStyle,
        roughness: styleManager.roughness,
      },
    ) as ArrowElementManager;

    connector.update({
      startArrowhead: styleManager.startArrowhead,
      endArrowhead:
        styleManager.endArrowhead === "none" ? "arrow" : styleManager.endArrowhead,
      routing: styleManager.arrowRouting,
    } as Partial<ArrowElementManager>);

    connector.setEndpoints(sx, sy, ex, ey);
    connector.setStartBinding(source.id);
    connector.setEndBinding(nextNode.id);

    elementManager.add(nextNode);
    elementManager.add(connector);
    selectionManager.selectElements([nextNode.id]);
    historyManager.snapshot();
    canvasManager.startLabelEditing(nextNode.id);
  };

  const handles: Array<{ dir: Direction; left: number; top: number; title: string }> = [
    { dir: "top", left: rect.left + rect.width / 2, top: rect.top - 22, title: "Add & connect above" },
    { dir: "right", left: rect.left + rect.width + 22, top: rect.top + rect.height / 2, title: "Add & connect right" },
    { dir: "bottom", left: rect.left + rect.width / 2, top: rect.top + rect.height + 22, title: "Add & connect below" },
    { dir: "left", left: rect.left - 22, top: rect.top + rect.height / 2, title: "Add & connect left" },
  ];

  return (
    <>
      {handles.map((h) => (
        <button
          key={h.dir}
          type="button"
          title={h.title}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            spawnConnected(h.dir);
          }}
          style={{ left: h.left, top: h.top }}
          className="
            absolute -translate-x-1/2 -translate-y-1/2 z-15
            w-5 h-5 rounded-full flex items-center justify-center
            bg-primary/90 hover:bg-primary text-primary-foreground
            text-xs font-bold shadow-md transition-transform hover:scale-110
            border border-background cursor-pointer
          "
        >
          +
        </button>
      ))}
    </>
  );
});

export default QuickAddHandles;

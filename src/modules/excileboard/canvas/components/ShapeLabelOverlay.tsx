import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import type { BaseElementManager } from "../../elements/managers/BaseElementManager";

const ShapeLabelOverlay = observer(function ShapeLabelOverlay() {
  const { rootStore } = useRootStore();
  const { canvasManager, elementManager, historyManager } = rootStore;
  const editingId = canvasManager.editingLabelId;

  const el = editingId ? elementManager.get(editingId) : undefined;
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Track viewport & scroll so overlay follows pan/zoom
  const zoom = canvasManager.zoomManager.zoomPercentage;
  const scrollX = canvasManager.panningManager.scrollX ?? 0;
  const scrollY = canvasManager.panningManager.scrollY ?? 0;
  void zoom;
  void scrollX;
  void scrollY;

  useEffect(() => {
    if (!editingId) return;
    const current = elementManager.get(editingId);
    setDraft(current?.label ?? "");
    const timer = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 10);
    return () => clearTimeout(timer);
  }, [editingId, elementManager]);

  if (!editingId || !el) return null;

  const bounds = el.getBounds();
  const rect = canvasManager.sceneBoundsToViewportRect(bounds);

  const isFrame = el.type === "frame";
  const isArrow = el.type === "arrow";

  const commit = () => {
    const trimmed = draft.trimEnd();
    if (trimmed !== el.label) {
      el.update({ label: trimmed } as Partial<BaseElementManager>);
      historyManager.snapshot();
    }
    canvasManager.stopLabelEditing();
  };

  const cancel = () => {
    canvasManager.stopLabelEditing();
  };

  let style: React.CSSProperties;
  if (isFrame) {
    style = {
      left: Math.max(8, rect.left + 8),
      top: Math.max(8, rect.top + 6),
      width: Math.min(220, Math.max(120, rect.width - 16)),
    };
  } else if (isArrow) {
    style = {
      left: rect.left + rect.width / 2 - 80,
      top: rect.top + rect.height / 2 - 18,
      width: 160,
    };
  } else {
    const boxW = Math.min(280, Math.max(120, rect.width - 12));
    const boxH = Math.min(180, Math.max(40, rect.height - 12));
    style = {
      left: rect.left + rect.width / 2 - boxW / 2,
      top: rect.top + rect.height / 2 - boxH / 2,
      width: boxW,
      minHeight: boxH,
    };
  }

  return (
    <div
      className="absolute z-30 pointer-events-auto"
      style={style}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <textarea
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
        placeholder={isFrame ? "Frame title..." : "Type label..."}
        rows={isFrame || isArrow ? 1 : 2}
        className="w-full h-full resize-none rounded-md border-2 border-primary bg-background/95 px-2.5 py-1.5 text-center text-sm font-medium text-foreground shadow-lg outline-none backdrop-blur-md"
      />
    </div>
  );
});

export default ShapeLabelOverlay;

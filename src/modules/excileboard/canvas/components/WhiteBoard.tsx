import { Point } from "fabric";
import { useEffect, useRef } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "../../../../store/RootStore";
import type { ContextMenuState } from "../../ui/CanvasContextMenu";

interface WhiteBoardProps {
  onCanvasContextMenu?: (menu: ContextMenuState) => void;
}

const WhiteBoard = observer(function WhiteBoard({
  onCanvasContextMenu,
}: WhiteBoardProps) {
  const { rootStore } = useRootStore();
  const { canvasManager, toolManager } = rootStore;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pinchStateRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    startZoom: number;
  } | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    canvasManager.init(canvasRef.current);
    toolManager.registerImagePicker(() => fileInputRef.current?.click());

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      canvasManager.resize(Math.floor(width), Math.floor(height));
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      toolManager.registerImagePicker(null);
      canvasManager.dispose();
    };
  }, [canvasManager, toolManager]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await canvasManager.insertImageFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    const pt = canvasManager.getScenePointFromClient(e.clientX, e.clientY);

    for (const file of files) {
      const restored = await rootStore.BoardManager.restoreDroppedSceneFile(
        file,
        pt.x,
        pt.y,
      );
      if (restored) return;
    }

    const imageFile = files.find((f) => f.type.startsWith("image/"));
    if (imageFile) {
      await canvasManager.insertImageFile(imageFile, pt.x, pt.y);
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pt = canvasManager.getScenePointFromClient(e.clientX, e.clientY);
    const hitId = canvasManager.fabricSyncManager.elementIdAt(pt.x, pt.y);
    if (hitId && !rootStore.selectionManager.selectedIds.has(hitId)) {
      rootStore.selectionManager.selectElements([hitId]);
    }
    onCanvasContextMenu?.({
      open: true,
      clientX: e.clientX,
      clientY: e.clientY,
      sceneX: pt.x,
      sceneY: pt.y,
    });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      pinchStateRef.current = {
        dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
        midX: (t1.clientX + t2.clientX) / 2,
        midY: (t1.clientY + t2.clientY) / 2,
        startZoom: canvasManager.zoomManager.zoomPercentage / 100 || 1,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      e.preventDefault();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const nextDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const nextMidX = (t1.clientX + t2.clientX) / 2;
      const nextMidY = (t1.clientY + t2.clientY) / 2;
      const prev = pinchStateRef.current;

      const canvas = canvasManager.canvas;
      if (canvas) {
        const dx = nextMidX - prev.midX;
        const dy = nextMidY - prev.midY;
        if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
          canvas.relativePan(new Point(dx, dy));
          canvasManager.panningManager.syncFromViewport();
        }
        if (prev.dist > 10) {
          const ratio = nextDist / prev.dist;
          canvasManager.zoomManager.setGestureZoom(prev.startZoom * ratio, {
            x: nextMidX,
            y: nextMidY,
          });
        }
      }
      prev.midX = nextMidX;
      prev.midY = nextMidY;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStateRef.current = null;
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden touch-none"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onContextMenu={handleContextMenu}
    >
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
});

export default WhiteBoard;

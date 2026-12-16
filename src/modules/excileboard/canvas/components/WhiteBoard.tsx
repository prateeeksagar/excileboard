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
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith("image/"),
    );
    if (!file) return;
    const pt = canvasManager.getScenePointFromClient(e.clientX, e.clientY);
    await canvasManager.insertImageFile(file, pt.x, pt.y);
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

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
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

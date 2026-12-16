import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { EyeOff, Keyboard, Map as MapIcon, Minimize2 } from "lucide-react";
import ShortcutDialog from "@/modules/shortcuts/components/ShortcutDialog";

const MAP_W = 184;
const MAP_H = 118;

const Minimap = observer(function Minimap() {
  const { rootStore } = useRootStore();
  const [collapsed, setCollapsed] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);
  const transformRef = useRef({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const elements = rootStore.elementManager.all;
  const bg = rootStore.canvasManager.canvasBackground;
  const zoom = rootStore.canvasManager.zoomManager.zoomPercentage;
  const scrollX = rootStore.canvasManager.panningManager.scrollX ?? 0;
  const scrollY = rootStore.canvasManager.panningManager.scrollY ?? 0;

  // Read observable element geometry so MobX tracks moves/resizes cleanly
  const elementSignature = elements
    .map((el) => {
      const b = el.getBounds();
      return `${el.id}:${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.width)},${Math.round(b.height)},${el.strokeColor},${el.fillColor}`;
    })
    .join("|");

  useEffect(() => {
    if (collapsed) return;
    const mapCanvas = canvasRef.current;
    const mainCanvas = rootStore.canvasManager.canvas;
    if (!mapCanvas) return;
    const ctx = mapCanvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    mapCanvas.width = MAP_W * dpr;
    mapCanvas.height = MAP_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = bg || "#fcfaf7";
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    const z = (zoom || 100) / 100;
    const cw = mainCanvas?.getWidth() || window.innerWidth;
    const ch = mainCanvas?.getHeight() || window.innerHeight;
    const vpX = -scrollX / z;
    const vpY = -scrollY / z;
    const vpW = cw / z;
    const vpH = ch / z;

    let minX = vpX;
    let minY = vpY;
    let maxX = vpX + vpW;
    let maxY = vpY + vpH;

    for (const el of elements) {
      const b = el.getBounds();
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }

    const pad = 120;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;

    const worldW = Math.max(maxX - minX, 200);
    const worldH = Math.max(maxY - minY, 150);
    const scale = Math.min(MAP_W / worldW, MAP_H / worldH);
    const offsetX = (MAP_W - worldW * scale) / 2 - minX * scale;
    const offsetY = (MAP_H - worldH * scale) / 2 - minY * scale;

    transformRef.current = { scale, offsetX, offsetY };

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    for (const el of elements) {
      const b = el.getBounds();
      const fill =
        el.fillColor && el.fillColor !== "transparent"
          ? el.fillColor
          : "rgba(148, 163, 184, 0.2)";
      ctx.fillStyle = fill;
      ctx.strokeStyle = el.strokeColor || "#64748b";
      ctx.lineWidth = Math.max(1 / scale, 0.8);

      if (el.type === "circle") {
        ctx.beginPath();
        ctx.ellipse(
          b.x + b.width / 2,
          b.y + b.height / 2,
          Math.max(b.width / 2, 2),
          Math.max(b.height / 2, 2),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(b.x, b.y, Math.max(b.width, 6), Math.max(b.height, 6));
        ctx.strokeRect(b.x, b.y, Math.max(b.width, 6), Math.max(b.height, 6));
      }
    }

    // Current viewport indicator box
    ctx.fillStyle = "rgba(171, 100, 39, 0.08)";
    ctx.strokeStyle = "#ab6427";
    ctx.lineWidth = 1.5 / scale;
    ctx.fillRect(vpX, vpY, vpW, vpH);
    ctx.strokeRect(vpX, vpY, vpW, vpH);
    ctx.restore();
  }, [collapsed, bg, zoom, scrollX, scrollY, elementSignature, elements, rootStore]);

  const panFromPointer = (clientX: number, clientY: number) => {
    const mapCanvas = canvasRef.current;
    if (!mapCanvas) return;
    const rect = mapCanvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { scale, offsetX, offsetY } = transformRef.current;
    const sceneX = (mx - offsetX) / scale;
    const sceneY = (my - offsetY) / scale;
    rootStore.canvasManager.panningManager.panToSceneCenter(sceneX, sceneY);
  };

  return (
    <>
      <div className="flex flex-col items-end gap-2">
        {!collapsed && (
          <div className="relative overflow-hidden rounded-lg border bg-background/95 text-foreground shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between border-b px-2 py-1 text-[10px] text-muted-foreground">
              <span className="font-medium">
                Minimap · {elements.length} {elements.length === 1 ? "item" : "items"}
              </span>
              <button
                onClick={() => setCollapsed(true)}
                className="rounded p-0.5 hover:bg-muted cursor-pointer"
                title="Collapse Minimap"
              >
                <Minimize2 className="h-3 w-3" />
              </button>
            </div>
            <canvas
              ref={canvasRef}
              style={{ width: MAP_W, height: MAP_H }}
              className="block cursor-crosshair"
              onMouseDown={(e) => {
                isDraggingRef.current = true;
                panFromPointer(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (isDraggingRef.current) {
                  panFromPointer(e.clientX, e.clientY);
                }
              }}
              onMouseUp={() => {
                isDraggingRef.current = false;
              }}
              onMouseLeave={() => {
                isDraggingRef.current = false;
              }}
            />
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {collapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-lg"
                  onClick={() => setCollapsed(false)}
                >
                  <MapIcon className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">Show Minimap</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon-lg"
                onClick={() => rootStore.themeManager.toggleZenMode()}
              >
                <EyeOff className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              Zen Mode <Kbd className="ml-1.5">Alt+Z</Kbd>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon-lg"
                onClick={() => setShortcutsOpen(true)}
              >
                <Keyboard className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Keyboard Shortcuts</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <ShortcutDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </>
  );
});

export default Minimap;

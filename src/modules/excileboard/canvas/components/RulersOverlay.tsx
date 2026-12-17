import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";

const RulersOverlay = observer(function RulersOverlay() {
  const { rootStore } = useRootStore();
  const { themeManager, canvasManager } = rootStore;
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  useEffect(() => {
    if (!themeManager.showRulers) return;
    const syncSize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    syncSize();
    const onMove = (e: PointerEvent) => setCursor({ x: e.clientX, y: e.clientY });
    window.addEventListener("resize", syncSize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("resize", syncSize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [themeManager.showRulers]);

  if (!themeManager.showRulers || themeManager.zenMode) return null;

  const zoom = canvasManager.zoomManager.zoomPercentage / 100 || 1;
  const scrollX = canvasManager.panningManager.scrollX ?? 0;
  const scrollY = canvasManager.panningManager.scrollY ?? 0;

  // Choose readable scene step based on zoom
  const rawStep = 100 / zoom;
  const niceSteps = [20, 50, 100, 200, 500, 1000];
  const step = niceSteps.find((s) => s >= rawStep) ?? 1000;

  const minSceneX = -scrollX / zoom;
  const maxSceneX = (viewport.w - scrollX) / zoom;
  const startX = Math.floor(minSceneX / step) * step;

  const minSceneY = -scrollY / zoom;
  const maxSceneY = (viewport.h - scrollY) / zoom;
  const startY = Math.floor(minSceneY / step) * step;

  const xTicks: Array<{ pos: number; label: number }> = [];
  for (let x = startX; x <= maxSceneX; x += step) {
    xTicks.push({ pos: x * zoom + scrollX, label: Math.round(x) });
  }

  const yTicks: Array<{ pos: number; label: number }> = [];
  for (let y = startY; y <= maxSceneY; y += step) {
    yTicks.push({ pos: y * zoom + scrollY, label: Math.round(y) });
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Top Ruler */}
      <div className="absolute top-0 left-5 right-0 h-5 border-b border-border/70 bg-background/80 backdrop-blur-xs overflow-hidden text-[9px] font-mono text-muted-foreground">
        {xTicks.map((t) => (
          <div
            key={t.label}
            style={{ left: t.pos - 20 }}
            className="absolute top-0 bottom-0 border-l border-border/80 pl-1 pt-0.5 leading-none"
          >
            {t.label}
          </div>
        ))}
        {cursor && (
          <div
            style={{ left: cursor.x - 20 }}
            className="absolute top-0 bottom-0 w-px bg-primary"
          />
        )}
      </div>

      {/* Left Ruler */}
      <div className="absolute top-5 left-0 bottom-0 w-5 border-r border-border/70 bg-background/80 backdrop-blur-xs overflow-hidden text-[9px] font-mono text-muted-foreground">
        {yTicks.map((t) => (
          <div
            key={t.label}
            style={{ top: t.pos - 20 }}
            className="absolute left-0 right-0 border-t border-border/80 pt-0.5 px-0.5 leading-none"
          >
            <span className="[writing-mode:vertical-rl] rotate-180 block">
              {t.label}
            </span>
          </div>
        ))}
        {cursor && (
          <div
            style={{ top: cursor.y - 20 }}
            className="absolute left-0 right-0 h-px bg-primary"
          />
        )}
      </div>

      {/* Corner Origin Cap */}
      <div className="absolute top-0 left-0 w-5 h-5 border-r border-b border-border/70 bg-background/90" />
    </div>
  );
});

export default RulersOverlay;

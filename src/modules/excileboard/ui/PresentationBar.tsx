import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ChevronLeft, ChevronRight, Printer, Sparkles, X } from "lucide-react";

const PresentationBar = observer(function PresentationBar() {
  const { rootStore } = useRootStore();
  const { themeManager, toolManager } = rootStore;

  if (!themeManager.isPresenting) return null;

  const slides = themeManager.slideFrames;
  const total = slides.length;
  const idx = Math.min(themeManager.currentSlideIndex, Math.max(0, total - 1));
  const current = slides[idx];
  const slideTitle = current?.label?.trim() || `Slide ${idx + 1}`;
  const isLaser = toolManager.activeTool === "laser";

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="
        print:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40
        flex items-center gap-1.5 px-3 py-1.5 rounded-full
        border bg-background/95 text-foreground backdrop-blur-md shadow-xl
      "
    >
      <Button
        size="icon-sm"
        variant="ghost"
        onClick={() => themeManager.prevSlide()}
        title="Previous Slide (Left Arrow)"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <div className="px-2 text-xs font-medium flex items-center gap-2 min-w-[120px] justify-center">
        <span className="font-mono text-muted-foreground">
          {idx + 1}/{Math.max(1, total)}
        </span>
        <span className="truncate max-w-[180px]">{slideTitle}</span>
      </div>

      <Button
        size="icon-sm"
        variant="ghost"
        onClick={() => themeManager.nextSlide()}
        title="Next Slide (Right Arrow)"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="h-4 mx-0.5" />

      <Button
        size="icon-sm"
        variant={isLaser ? "default" : "ghost"}
        onClick={() => toolManager.setActiveTool(isLaser ? "select" : "laser")}
        title="Toggle Laser Pointer (L)"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </Button>

      <Button
        size="icon-sm"
        variant="ghost"
        onClick={() => window.print()}
        title="Print / Save as PDF"
      >
        <Printer className="h-3.5 w-3.5" />
      </Button>

      <Separator orientation="vertical" className="h-4 mx-0.5" />

      <Button
        size="sm"
        variant="ghost"
        className="h-7 px-2 text-xs gap-1"
        onClick={() => themeManager.stopPresentation()}
        title="Exit Presentation (Esc)"
      >
        <X className="h-3.5 w-3.5" />
        <span>Exit</span>
      </Button>
    </div>
  );
});

export default PresentationBar;

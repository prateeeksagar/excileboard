import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ImageElementManager } from "../../elements/managers/ImageElementManager";
import { RotateCcw } from "lucide-react";

interface ImageCropDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  elementId: string | null;
}

const ImageCropDialog = observer(function ImageCropDialog({
  open,
  onOpenChange,
  elementId,
}: ImageCropDialogProps) {
  const { rootStore } = useRootStore();
  const el = elementId ? rootStore.elementManager.get(elementId) : undefined;
  const img = el instanceof ImageElementManager ? el : null;

  const [leftPct, setLeftPct] = useState(0);
  const [topPct, setTopPct] = useState(0);
  const [rightPct, setRightPct] = useState(0);
  const [bottomPct, setBottomPct] = useState(0);

  useEffect(() => {
    if (!open || !img) return;
    setLeftPct(Math.round(img.cropX * 100));
    setTopPct(Math.round(img.cropY * 100));
    setRightPct(Math.max(0, Math.round((1 - img.cropX - img.cropW) * 100)));
    setBottomPct(Math.max(0, Math.round((1 - img.cropY - img.cropH) * 100)));
  }, [open, img]);

  if (!img) return null;

  const cropW = Math.max(0.1, (100 - leftPct - rightPct) / 100);
  const cropH = Math.max(0.1, (100 - topPct - bottomPct) / 100);

  const handleApply = () => {
    const newCropX = leftPct / 100;
    const newCropY = topPct / 100;
    const oldW = img.cropW || 1;
    const oldH = img.cropH || 1;
    const nextWidth = Math.max(24, Math.round((img.width / oldW) * cropW));
    const nextHeight = Math.max(24, Math.round((img.height / oldH) * cropH));

    img.update({
      cropX: newCropX,
      cropY: newCropY,
      cropW,
      cropH,
      width: nextWidth,
      height: nextHeight,
    });
    rootStore.historyManager.snapshot();
    rootStore.toastManager.show("Applied image crop", "success");
    onOpenChange(false);
  };

  const handleResetCrop = () => {
    setLeftPct(0);
    setTopPct(0);
    setRightPct(0);
    setBottomPct(0);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Crop Image</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="relative mx-auto flex h-48 w-full items-center justify-center overflow-hidden rounded-lg border checkerstyle">
            <div className="relative max-h-full max-w-full overflow-hidden">
              <img
                src={img.src}
                alt={img.fileName || "Crop preview"}
                className="max-h-44 w-auto object-contain block select-none"
              />
              <div
                className="pointer-events-none absolute border-2 border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  right: `${rightPct}%`,
                  bottom: `${bottomPct}%`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Left Trim</span>
                <span className="font-mono">{leftPct}%</span>
              </div>
              <Slider
                max={Math.max(0, 85 - rightPct)}
                value={[leftPct]}
                onValueChange={([v]) => setLeftPct(v)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Right Trim</span>
                <span className="font-mono">{rightPct}%</span>
              </div>
              <Slider
                max={Math.max(0, 85 - leftPct)}
                value={[rightPct]}
                onValueChange={([v]) => setRightPct(v)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Top Trim</span>
                <span className="font-mono">{topPct}%</span>
              </div>
              <Slider
                max={Math.max(0, 85 - bottomPct)}
                value={[topPct]}
                onValueChange={([v]) => setTopPct(v)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span>Bottom Trim</span>
                <span className="font-mono">{bottomPct}%</span>
              </div>
              <Slider
                max={Math.max(0, 85 - topPct)}
                value={[bottomPct]}
                onValueChange={([v]) => setBottomPct(v)}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <Button variant="ghost" className="gap-1.5" onClick={handleResetCrop}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleApply}>Apply Crop</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

export default ImageCropDialog;

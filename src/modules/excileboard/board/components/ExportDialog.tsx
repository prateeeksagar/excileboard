import { useEffect, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Copy, Download, FileCode2, FileJson, Image as ImageIcon } from "lucide-react";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ExportDialog = observer(function ExportDialog({
  open,
  onOpenChange,
}: ExportDialogProps) {
  const { rootStore } = useRootStore();
  const [scale, setScale] = useState<number>(2);
  const [includeBackground, setIncludeBackground] = useState(true);
  const [selectionOnly, setSelectionOnly] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const hasSelection = rootStore.selectionManager.hasSelection;
  const hasElements = rootStore.elementManager.all.length > 0;

  useEffect(() => {
    if (!open) return;
    const effectiveSelOnly = selectionOnly && hasSelection;
    const url = rootStore.BoardManager.exportToPNGDataURL({
      scale: 1,
      includeBackground,
      selectionOnly: effectiveSelOnly,
    });
    setPreviewUrl(url);
  }, [open, includeBackground, selectionOnly, hasSelection, rootStore]);

  const exportOpts = {
    scale,
    includeBackground,
    selectionOnly: selectionOnly && hasSelection,
  };

  const handleCopyPng = async () => {
    const ok = await rootStore.BoardManager.copyPNGToClipboard(exportOpts);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Export Board</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex h-48 w-full items-center justify-center overflow-hidden rounded-lg border checkerstyle">
            {hasElements && previewUrl ? (
              <img
                src={previewUrl}
                alt="Export preview"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-xs text-muted-foreground bg-background/80 px-3 py-1 rounded-full border">
                Add shapes to preview export
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="flex items-center justify-between rounded-md border p-2.5 cursor-pointer hover:bg-muted/40">
              <span>Include Background</span>
              <input
                type="checkbox"
                checked={includeBackground}
                onChange={(e) => setIncludeBackground(e.target.checked)}
                className="accent-primary h-4 w-4"
              />
            </label>

            <label
              className={`flex items-center justify-between rounded-md border p-2.5 ${
                hasSelection
                  ? "cursor-pointer hover:bg-muted/40"
                  : "opacity-50 cursor-not-allowed"
              }`}
            >
              <span>Selection Only</span>
              <input
                type="checkbox"
                disabled={!hasSelection}
                checked={selectionOnly && hasSelection}
                onChange={(e) => setSelectionOnly(e.target.checked)}
                className="accent-primary h-4 w-4"
              />
            </label>
          </div>

          <div className="flex items-center justify-between rounded-md border p-2.5 text-xs">
            <span>PNG Resolution Scale</span>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={scale === s ? "default" : "outline"}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setScale(s)}
                >
                  {s}x
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              disabled={!hasElements}
              onClick={() => rootStore.BoardManager.downloadPNG(exportOpts)}
              className="gap-2"
            >
              <ImageIcon className="h-4 w-4" />
              Download PNG
            </Button>

            <Button
              variant="outline"
              disabled={!hasElements}
              onClick={handleCopyPng}
              className="gap-2"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" />
                  Copied PNG!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy PNG
                </>
              )}
            </Button>

            <Button
              variant="outline"
              disabled={!hasElements}
              onClick={() => rootStore.BoardManager.downloadSVG(exportOpts)}
              className="gap-2"
            >
              <FileCode2 className="h-4 w-4" />
              Download SVG
            </Button>

            <Button
              variant="outline"
              onClick={() => rootStore.BoardManager.downloadJSON()}
              className="gap-2"
            >
              <FileJson className="h-4 w-4" />
              <Download className="h-3.5 w-3.5" />
              Save .json
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});

export default ExportDialog;

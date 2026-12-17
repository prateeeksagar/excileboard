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
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Frame, Link2Off } from "lucide-react";

interface LinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  elementId: string | null;
}

const LinkDialog = observer(function LinkDialog({
  open,
  onOpenChange,
  elementId,
}: LinkDialogProps) {
  const { rootStore } = useRootStore();
  const el = elementId ? rootStore.elementManager.get(elementId) : undefined;
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (open) {
      setUrl(el?.link ?? "");
    }
  }, [open, el]);

  if (!el) return null;

  const frames = rootStore.elementManager.all.filter(
    (item) => item.type === "frame" && item.id !== el.id,
  );

  const handleSave = () => {
    el.update({ link: url.trim() });
    rootStore.historyManager.snapshot();
    rootStore.toastManager.show(
      url.trim() ? "Attached link to element" : "Removed link",
      "success",
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Element Hyperlink</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
            }}
            placeholder="https://example.com or #frame:id"
            autoFocus
          />

          {frames.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">
                Or link to a Frame on this board:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {frames.map((f) => (
                  <Button
                    key={f.id}
                    size="sm"
                    variant={url === `#frame:${f.id}` ? "default" : "outline"}
                    className="h-7 text-xs gap-1"
                    onClick={() => setUrl(`#frame:${f.id}`)}
                  >
                    <Frame className="h-3 w-3" />
                    {f.label || "Frame"}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          {el.link ? (
            <Button
              variant="ghost"
              className="text-destructive gap-1.5"
              onClick={() => {
                el.update({ link: "" });
                rootStore.historyManager.snapshot();
                onOpenChange(false);
              }}
            >
              <Link2Off className="h-3.5 w-3.5" />
              Remove Link
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Link</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

export default LinkDialog;

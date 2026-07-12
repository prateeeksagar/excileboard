import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";

interface ShortcutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ShortcutDialog({ open, onOpenChange }: ShortcutDialogProps) {
  const { rootStore } = useRootStore();

  // Group shortcuts by category
  const shortcutsByCategory = rootStore.shortcutManager.getShortcutsList().reduce((acc, shortcut) => {
    acc[shortcut.category] = acc[shortcut.category] || [];
    acc[shortcut.category].push(shortcut);
    return acc;
  }, {} as Record<string, { keys: string[]; description: string; category: string }[]>);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <div className="py-2 max-h-[400px] overflow-y-auto space-y-5 pr-2">
          {Object.entries(shortcutsByCategory).map(([category, items]) => (
            <div key={category} className="space-y-2">
              <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b pb-1">
                {category}
              </h4>
              <div className="space-y-1.5">
                {items.map((item) => (
                  <div key={item.description} className="flex justify-between items-center text-xs">
                    <span className="text-muted-foreground font-medium">{item.description}</span>
                    <div className="flex items-center gap-1.5">
                      {item.keys.map((key, i) => (
                        <span key={key} className="flex items-center gap-1">
                          {i > 0 && <span className="text-[10px] text-muted-foreground">+</span>}
                          <Kbd>{key}</Kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default observer(ShortcutDialog);

import { useMemo, useState } from "react";
import { observer } from "mobx-react-lite";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRootStore } from "@/store/RootStore";
import { parseDiagramInput } from "../mermaidParser";
import { Sparkles } from "lucide-react";

const PRESETS: Array<{ label: string; code: string }> = [
  {
    label: "Auth Flow",
    code: `flowchart TD
  A([User Visits App]) --> B{Has Session?}
  B -->|Yes| C[Open Workspace]
  B -->|No| D[Sign In Screen]
  D --> E[Verify Token] --> C`,
  },
  {
    label: "Cloud Stack",
    code: `flowchart LR
  subgraph Edge
    Client((Browser)) --> CDN[CDN Cache]
  end
  subgraph Core
    CDN --> API[API Gateway]
    API --> Worker[Queue Worker]
    API -.-> DB[(Postgres)]
  end`,
  },
  {
    label: "Project Outline",
    code: `Product Launch
  Research
    User Interviews
    Competitor Audit
  Engineering
    Build Core Canvas
    Offline Storage
  Release?
    QA Signoff`,
  },
];

const MermaidImportDialog = observer(function MermaidImportDialog() {
  const { rootStore } = useRootStore();
  const {
    themeManager,
    canvasManager,
    elementManager,
    selectionManager,
    historyManager,
    toastManager,
  } = rootStore;

  const [source, setSource] = useState(PRESETS[0].code);

  const preview = useMemo(() => {
    return parseDiagramInput(source, canvasManager.getViewportSceneCenter());
  }, [source, canvasManager]);

  const handleInsert = () => {
    const center = canvasManager.getViewportSceneCenter();
    const result = parseDiagramInput(source, center);
    if (result.elements.length === 0) {
      toastManager.show("Nothing recognized to generate", "default");
      return;
    }

    const insertedIds: string[] = [];
    for (const el of result.elements) {
      elementManager.add(el);
      insertedIds.push(el.id);
    }
    rootStore.toolManager.setActiveTool("select");
    selectionManager.selectElements(insertedIds);
    historyManager.snapshot();
    canvasManager.fitToContent();
    themeManager.setMermaidDialogOpen(false);
    toastManager.show(
      `Generated ${result.nodeCount} nodes & ${result.edgeCount} connectors`,
      "success",
    );
  };

  return (
    <Dialog
      open={themeManager.mermaidDialogOpen}
      onOpenChange={(open) => themeManager.setMermaidDialogOpen(open)}
    >
      <DialogContent className="sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Mermaid & Outline to Diagram
          </DialogTitle>
          <DialogDescription>
            Paste Mermaid flowchart syntax (<code className="text-xs">flowchart TD / LR</code>,{" "}
            <code className="text-xs">subgraph</code>) or an indented text outline.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground mr-1">Templates:</span>
            {PRESETS.map((preset) => (
              <Button
                key={preset.label}
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setSource(preset.code)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <Textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            rows={10}
            className="font-mono text-xs leading-relaxed"
            placeholder="flowchart TD&#10;  Start([Start]) --> Step[Do Work]"
          />

          <div className="flex items-center justify-between text-xs text-muted-foreground rounded-lg bg-muted/50 px-3 py-2">
            <span>
              Mode:{" "}
              <strong className="text-foreground capitalize">{preview.mode}</strong>{" "}
              ({preview.direction})
            </span>
            <span>
              Detected:{" "}
              <strong className="text-foreground">{preview.nodeCount}</strong> nodes,{" "}
              <strong className="text-foreground">{preview.edgeCount}</strong> connectors
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => themeManager.setMermaidDialogOpen(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={handleInsert}
            disabled={preview.elements.length === 0}
          >
            Insert Diagram
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

export default MermaidImportDialog;

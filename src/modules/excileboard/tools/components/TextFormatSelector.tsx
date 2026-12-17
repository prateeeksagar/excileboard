import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { useRootStore } from "@/store/RootStore";
import { observer } from "mobx-react-lite";
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Italic,
  Maximize,
  Underline,
} from "lucide-react";

const TextFormatSelector = observer(function TextFormatSelector() {
  const { rootStore } = useRootStore();
  const { styleManager, selectionManager } = rootStore;
  const first = selectionManager.selectedElements[0];
  const isShapeWithLabel =
    first &&
    (first.type === "rectangle" ||
      first.type === "circle" ||
      first.type === "diamond") &&
    Boolean(first.label?.trim());

  return (
    <div className="flex flex-col gap-2 items-start justify-start p-1">
      <span className="text-xs text-start w-full">Text Style</span>
      <div className="flex flex-wrap gap-1.5 items-center">
        <ButtonGroup>
          <Button
            size="icon-sm"
            title="Bold"
            variant={styleManager.fontBold ? "default" : "outline"}
            onClick={() => styleManager.setFontBold(!styleManager.fontBold)}
          >
            <Bold className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            title="Italic"
            variant={styleManager.fontItalic ? "default" : "outline"}
            onClick={() => styleManager.setFontItalic(!styleManager.fontItalic)}
          >
            <Italic className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            title="Underline"
            variant={styleManager.fontUnderline ? "default" : "outline"}
            onClick={() =>
              styleManager.setFontUnderline(!styleManager.fontUnderline)
            }
          >
            <Underline className="h-3.5 w-3.5" />
          </Button>
        </ButtonGroup>

        {isShapeWithLabel && (
          <ButtonGroup>
            <Button
              size="icon-sm"
              title="Align Label Top"
              variant={styleManager.verticalAlign === "top" ? "default" : "outline"}
              onClick={() => styleManager.setVerticalAlign("top")}
            >
              <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              title="Align Label Middle"
              variant={
                styleManager.verticalAlign === "middle" ? "default" : "outline"
              }
              onClick={() => styleManager.setVerticalAlign("middle")}
            >
              <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon-sm"
              title="Align Label Bottom"
              variant={
                styleManager.verticalAlign === "bottom" ? "default" : "outline"
              }
              onClick={() => styleManager.setVerticalAlign("bottom")}
            >
              <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
            </Button>
          </ButtonGroup>
        )}
      </div>

      {isShapeWithLabel && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 w-full text-xs gap-1.5"
          title="Resize shape to neatly fit its label"
          onClick={() => selectionManager.autoFitShapeToText()}
        >
          <Maximize className="h-3.5 w-3.5" />
          Auto-Fit Shape to Text
        </Button>
      )}
    </div>
  );
});

export default TextFormatSelector;

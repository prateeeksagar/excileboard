import { observer } from "mobx-react-lite"
import { Button } from "@/components/ui/button"
import {
    ButtonGroup,
    ButtonGroupSeparator,
    ButtonGroupText,
} from "@/components/ui/button-group"
import { useRootStore } from "@/store/RootStore"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd, KbdGroup } from "@/components/ui/kbd"

function ZoomControls() {
    const { rootStore } = useRootStore()
    const zoom = rootStore.canvasManager.zoomManager
    return (
        <ButtonGroup className="">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size={"icon-lg"} onClick={() => zoom.zoomOut()}>-</Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                    Zoom Out
                    <KbdGroup className="ml-1.5">
                        <Kbd>Ctrl</Kbd>
                        <Kbd>-</Kbd>
                    </KbdGroup>
                </TooltipContent>
            </Tooltip>

            <ButtonGroupSeparator />
            <ButtonGroupText>{Math.trunc(zoom.getZoomPercent())}%</ButtonGroupText>

            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="outline" size={"icon-lg"} onClick={() => zoom.zoomIn()}>+</Button>
                </TooltipTrigger>
                <TooltipContent side="top">
                    Zoom In
                    <KbdGroup className="ml-1.5">
                        <Kbd>Ctrl</Kbd>
                        <Kbd>+</Kbd>
                    </KbdGroup>
                </TooltipContent>
            </Tooltip>
        </ButtonGroup>
    )
}

export default observer(ZoomControls)

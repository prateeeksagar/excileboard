import { Textbox, type TextboxProps, type TOptions } from "fabric";

export interface StickyNoteOptions extends Partial<TextboxProps> {
  stickyMinHeight?: number;
  stickyColor?: string;
  stickyPadding?: number;
  stickyRadius?: number;
}

/**
 * Single Fabric Textbox subclass representing a sticky note card.
 * Renders a rounded paper background with soft shadow and subtle fold accent
 * while keeping native Fabric text editing, selection, and wrapping.
 */
export class StickyNoteObject extends Textbox {
  stickyMinHeight: number;
  stickyColor: string;
  stickyPadding: number;
  stickyRadius: number;
  private _textContentHeight = 0;

  constructor(text: string, options: TOptions<StickyNoteOptions> = {}) {
    const {
      stickyMinHeight = 180,
      stickyColor = "#fff3bf",
      stickyPadding = 18,
      stickyRadius = 12,
      ...rest
    } = options;

    super(text, {
      originX: "left",
      originY: "top",
      splitByGrapheme: false,
      lockScalingY: false,
      ...rest,
    });

    this.stickyMinHeight = stickyMinHeight;
    this.stickyColor = stickyColor;
    this.stickyPadding = stickyPadding;
    this.stickyRadius = stickyRadius;
    this.initDimensions();
  }

  override initDimensions(): void {
    super.initDimensions();
    this._textContentHeight = this.height;
    const minH = this.stickyMinHeight || 180;
    const pad = this.stickyPadding ?? 18;
    this.height = Math.max(this._textContentHeight + pad * 2, minH);
  }

  override _wrapText(lines: string[], desiredWidth: number): string[][] {
    const pad = this.stickyPadding ?? 18;
    const innerWidth = Math.max(24, desiredWidth - pad * 2);
    return super._wrapText(lines, innerWidth);
  }

  override _getLeftOffset(): number {
    const pad = this.stickyPadding ?? 18;
    return this.direction === "ltr"
      ? -this.width / 2 + pad
      : this.width / 2 - pad;
  }

  override _getTopOffset(): number {
    const pad = this.stickyPadding ?? 18;
    return -this.height / 2 + pad;
  }

  override _getLineLeftOffset(lineIndex: number): number {
    const pad = this.stickyPadding ?? 18;
    const innerWidth = Math.max(24, this.width - pad * 2);
    const lineWidth = this.getLineWidth(lineIndex);
    const diff = Math.max(0, innerWidth - lineWidth);
    if (this.textAlign === "center" || this.textAlign === "justify-center") {
      return diff / 2;
    }
    if (this.textAlign === "right" || this.textAlign === "justify-right") {
      return diff;
    }
    return 0;
  }

  override _renderBackground(ctx: CanvasRenderingContext2D): void {
    const w = this.width;
    const h = this.height;
    const x = -w / 2;
    const y = -h / 2;
    const r = Math.min(this.stickyRadius ?? 12, w / 4, h / 4);
    const fold = Math.min(18, w / 5, h / 5);

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - fold);
    ctx.lineTo(x + w - fold, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = this.stickyColor || "#fff3bf";
    ctx.fill();

    // Reset shadow before drawing border & fold accent
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.12)";
    ctx.stroke();

    // Subtle folded corner flap
    ctx.beginPath();
    ctx.moveTo(x + w - fold, y + h);
    ctx.lineTo(x + w - fold, y + h - fold);
    ctx.lineTo(x + w, y + h - fold);
    ctx.closePath();
    ctx.fillStyle = "rgba(15, 23, 42, 0.08)";
    ctx.fill();

    ctx.restore();
  }

  override _toSVG(): string[] {
    const w = this.width;
    const h = this.height;
    const x = -w / 2;
    const y = -h / 2;
    const r = Math.min(this.stickyRadius ?? 12, w / 4, h / 4);
    const fill = this.stickyColor || "#fff3bf";
    const cardSvg = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="${fill}" stroke="rgba(15,23,42,0.14)" stroke-width="1" />\n`;
    return [cardSvg, ...super._toSVG()];
  }
}

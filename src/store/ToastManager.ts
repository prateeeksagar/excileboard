import { makeAutoObservable } from "mobx";
import { nanoid } from "nanoid";

export interface ToastItem {
  id: string;
  message: string;
  tone: "default" | "success" | "info";
}

export class ToastManager {
  toasts: ToastItem[] = [];

  constructor() {
    makeAutoObservable(this);
  }

  show(
    message: string,
    tone: ToastItem["tone"] = "default",
    durationMs = 2200,
  ) {
    const id = nanoid(6);
    this.toasts.push({ id, message, tone });
    if (this.toasts.length > 3) {
      this.toasts.shift();
    }
    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  dismiss(id: string) {
    this.toasts = this.toasts.filter((t) => t.id !== id);
  }
}

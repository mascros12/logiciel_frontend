import { Component, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-image-focus',
  standalone: true,
  templateUrl: './image-focus.html',
  styleUrl: './image-focus.scss',
})
export class ImageFocus {
  readonly src = input.required<string>();
  readonly focusX = input(0.5);
  readonly focusY = input(0.5);
  readonly focusChange = output<{ x: number; y: number }>();

  private readonly photo = viewChild<ElementRef<HTMLImageElement>>('photo');
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  position(): string {
    return `${this.focusX() * 100}% ${this.focusY() * 100}%`;
  }

  start(event: PointerEvent): void {
    this.dragging = true;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  move(event: PointerEvent): void {
    if (!this.dragging) return;
    const image = this.photo()?.nativeElement;
    const frame = event.currentTarget as HTMLElement;
    if (!image?.naturalWidth || !image.naturalHeight) return;
    const scale = Math.max(
      frame.clientWidth / image.naturalWidth,
      frame.clientHeight / image.naturalHeight,
    );
    const overflowX = image.naturalWidth * scale - frame.clientWidth;
    const overflowY = image.naturalHeight * scale - frame.clientHeight;
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    let x = this.focusX();
    let y = this.focusY();
    if (overflowX > 1) x -= dx / overflowX;
    if (overflowY > 1) y -= dy / overflowY;
    this.focusChange.emit({
      x: clamp(x),
      y: clamp(y),
    });
  }

  end(): void {
    this.dragging = false;
  }
}

function clamp(value: number): number {
  const limited = Math.min(1, Math.max(0, value));
  return Math.round(limited * 1000) / 1000;
}

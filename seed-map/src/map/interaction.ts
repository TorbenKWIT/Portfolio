import type { Camera } from './camera.ts';
import type { MapRenderer } from './renderer.ts';

export interface InteractionCallbacks {
  onHoverBlock: (blockX: number, blockZ: number) => void;
  onClickMap: (screenX: number, screenY: number, blockX: number, blockZ: number) => void;
  onViewChanged: () => void;
  onClosePopover: () => void;
  onToggleExpand: () => void;
  onRandomSeed: () => void;
  onRecenter: () => void;
}

export class MapInteraction {
  private readonly canvas: HTMLCanvasElement;
  private readonly camera: Camera;
  private readonly renderer: MapRenderer;
  private readonly callbacks: InteractionCallbacks;

  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private downPointerId: number | null = null;
  private downPos: { x: number; y: number } | null = null;
  private movedDist = 0;
  private lastPinchDist = 0;
  private hoverThrottleTimer = 0;
  private pendingHover: { x: number; z: number } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    camera: Camera,
    renderer: MapRenderer,
    callbacks: InteractionCallbacks,
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.renderer = renderer;
    this.callbacks = callbacks;

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    if (this.hoverThrottleTimer) {
      window.clearTimeout(this.hoverThrottleTimer);
    }
  }

  private getLocalCoords(e: PointerEvent | WheelEvent): { sx: number; sy: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.canvas.setPointerCapture(e.pointerId);
    const { sx, sy } = this.getLocalCoords(e);
    this.activePointers.set(e.pointerId, { x: sx, y: sy });

    if (this.activePointers.size === 1) {
      this.downPointerId = e.pointerId;
      this.downPos = { x: sx, y: sy };
      this.movedDist = 0;
      this.canvas.classList.add('dragging');
    } else if (this.activePointers.size === 2) {
      this.downPointerId = null;
      this.downPos = null;
      this.lastPinchDist = this.getPinchDistance();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const { sx, sy } = this.getLocalCoords(e);
    const prev = this.activePointers.get(e.pointerId);

    if (prev && this.activePointers.size === 1) {
      const dx = sx - prev.x;
      const dy = sy - prev.y;
      prev.x = sx;
      prev.y = sy;
      this.movedDist += Math.hypot(dx, dy);
      this.camera.panByPixels(dx, dy);
      this.renderer.markDirty();
      this.callbacks.onViewChanged();
    } else if (prev && this.activePointers.size === 2) {
      prev.x = sx;
      prev.y = sy;
      const dist = this.getPinchDistance();
      if (this.lastPinchDist > 0 && dist > 0) {
        const factor = this.lastPinchDist / dist;
        const mid = this.getPinchMidpoint();
        const { width, height } = this.renderer.getViewportSize();
        if (this.camera.zoomAt(factor, mid.x, mid.y, width, height)) {
          this.renderer.markDirty();
          this.callbacks.onViewChanged();
        }
      }
      this.lastPinchDist = dist;
    } else if (this.activePointers.size === 0) {
      const hit = this.renderer.hitTestMarker(sx, sy);
      this.canvas.style.cursor = hit ? 'pointer' : '';
    }

    // Update hover coordinates
    const { width, height } = this.renderer.getViewportSize();
    const world = this.camera.screenToWorld(sx, sy, width, height);
    const bx = Math.floor(world.wx);
    const bz = Math.floor(world.wz);
    this.pendingHover = { x: bx, z: bz };
    if (!this.hoverThrottleTimer) {
      this.hoverThrottleTimer = window.setTimeout(() => {
        this.hoverThrottleTimer = 0;
        if (this.pendingHover) {
          this.callbacks.onHoverBlock(this.pendingHover.x, this.pendingHover.z);
          this.pendingHover = null;
        }
      }, 45);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasClick =
      this.downPointerId === e.pointerId &&
      this.downPos !== null &&
      this.movedDist < 6 &&
      this.activePointers.size === 1;

    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }
    if (this.activePointers.size === 0) {
      this.canvas.classList.remove('dragging');
      this.downPointerId = null;
      this.downPos = null;
    }

    if (wasClick) {
      const { sx, sy } = this.getLocalCoords(e);
      const { width, height } = this.renderer.getViewportSize();
      const world = this.camera.screenToWorld(sx, sy, width, height);
      this.callbacks.onClickMap(sx, sy, Math.floor(world.wx), Math.floor(world.wz));
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const { sx, sy } = this.getLocalCoords(e);
    const { width, height } = this.renderer.getViewportSize();
    const factor = e.deltaY > 0 ? 1.18 : 1 / 1.18;
    if (this.camera.zoomAt(factor, sx, sy, width, height)) {
      this.renderer.markDirty();
      this.callbacks.onViewChanged();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      return;
    }

    const panStep = 64;
    const { width, height } = this.renderer.getViewportSize();

    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.camera.panByPixels(panStep, 0);
        this.renderer.markDirty();
        this.callbacks.onViewChanged();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.camera.panByPixels(-panStep, 0);
        this.renderer.markDirty();
        this.callbacks.onViewChanged();
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.camera.panByPixels(0, panStep);
        this.renderer.markDirty();
        this.callbacks.onViewChanged();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.camera.panByPixels(0, -panStep);
        this.renderer.markDirty();
        this.callbacks.onViewChanged();
        break;
      case '+':
      case '=':
        if (this.camera.zoomAt(0.75, width * 0.5, height * 0.5, width, height)) {
          this.renderer.markDirty();
          this.callbacks.onViewChanged();
        }
        break;
      case '-':
      case '_':
        if (this.camera.zoomAt(1 / 0.75, width * 0.5, height * 0.5, width, height)) {
          this.renderer.markDirty();
          this.callbacks.onViewChanged();
        }
        break;
      case 'r':
      case 'R':
        this.callbacks.onRandomSeed();
        break;
      case '0':
        this.callbacks.onRecenter();
        break;
      case 't':
      case 'T':
        this.callbacks.onToggleExpand();
        break;
      case 'Escape':
        this.callbacks.onClosePopover();
        break;
    }
  };

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private getPinchMidpoint(): { x: number; y: number } {
    const pts = Array.from(this.activePointers.values());
    return {
      x: (pts[0].x + pts[1].x) * 0.5,
      y: (pts[0].y + pts[1].y) * 0.5,
    };
  }
}

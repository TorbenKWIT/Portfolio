import type { MapMarker } from '../map/structureCache.ts';
import { blockToChunk } from '../map/camera.ts';
import { makeFeatureChipSvg } from '../map/icons.ts';
import { formatBiomeName } from '../data/biomes.ts';

export type TpYMode = 'tilde' | 'exact';

export interface PopoverTarget {
  x: number;
  z: number;
  marker: MapMarker | null;
  biomeName: string;
  biomeColorHex: string;
  suggestedY: number | null;
  ySourceLabel: string;
  completed: boolean;
}

export function formatTpCommand(
  x: number,
  z: number,
  yMode: TpYMode,
  yValue: number | null,
): string {
  const ix = Math.trunc(x);
  const iz = Math.trunc(z);
  const yPart = yMode === 'exact' && yValue !== null ? String(Math.trunc(yValue)) : '~';
  return `/tp @s ${ix} ${yPart} ${iz}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export interface PopoverCallbacks {
  onClose: () => void;
  onToggleCompleted: (markerKey: string, completed: boolean) => void;
}

export class MapPopover {
  private readonly el: HTMLDivElement;
  private readonly callbacks: PopoverCallbacks;
  private target: PopoverTarget | null = null;
  private yMode: TpYMode = 'tilde';
  private copyResetTimer = 0;

  constructor(parent: HTMLElement, callbacks: PopoverCallbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'map-popover hidden';
    parent.appendChild(this.el);
  }

  getTarget(): PopoverTarget | null {
    return this.target;
  }

  show(target: PopoverTarget, screenX: number, screenY: number, viewportW: number, viewportH: number): void {
    this.target = { ...target };
    this.render();
    this.el.classList.remove('hidden');
    this.updatePosition(screenX, screenY, viewportW, viewportH);
  }

  updateProbe(biomeName: string, biomeColorHex: string, approxY: number | null): void {
    if (!this.target) return;
    this.target.biomeName = biomeName;
    this.target.biomeColorHex = biomeColorHex;
    if (this.target.marker?.feature.knownY !== undefined) {
      this.target.suggestedY = this.target.marker.feature.knownY;
      this.target.ySourceLabel = 'Structure Y';
    } else if (approxY !== null) {
      this.target.suggestedY = approxY + 2;
      this.target.ySourceLabel = 'Surface Y';
    } else {
      this.target.suggestedY = null;
      this.target.ySourceLabel = '';
    }
    this.render();
  }

  updatePosition(screenX: number, screenY: number, viewportW: number, viewportH: number): void {
    if (!this.target || this.el.classList.contains('hidden')) return;
    const w = this.el.offsetWidth || 270;
    const h = this.el.offsetHeight || 170;
    const margin = 12;

    let left = screenX - w * 0.5;
    let top = screenY - h - 18;

    if (top < margin) {
      top = screenY + 20;
    }
    left = Math.max(margin, Math.min(viewportW - w - margin, left));
    top = Math.max(margin, Math.min(viewportH - h - margin, top));

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  hide(): void {
    this.target = null;
    this.el.classList.add('hidden');
    if (this.copyResetTimer) {
      window.clearTimeout(this.copyResetTimer);
      this.copyResetTimer = 0;
    }
  }

  private render(): void {
    const t = this.target;
    if (!t) return;

    const cx = blockToChunk(t.x);
    const cz = blockToChunk(t.z);
    const cmd = formatTpCommand(t.x, t.z, this.yMode, t.suggestedY);
    const titleHtml = t.marker
      ? `${makeFeatureChipSvg(t.marker.feature)}<span>${t.marker.feature.name}</span>`
      : `<span class="pin-dot"></span><span>Selected Location</span>`;

    const yToggleHtml =
      t.suggestedY !== null
        ? `
          <div class="popover-ymode">
            <button type="button" class="ymode-btn ${this.yMode === 'tilde' ? 'active' : ''}" data-ymode="tilde">Y: ~</button>
            <button type="button" class="ymode-btn ${this.yMode === 'exact' ? 'active' : ''}" data-ymode="exact">${t.ySourceLabel}: ${t.suggestedY}</button>
          </div>
        `
        : '';

    const completedHtml = t.marker
      ? `
        <label class="popover-completed">
          <input type="checkbox" id="popover-completed-chk" ${t.completed ? 'checked' : ''} />
          <span>Mark as completed</span>
        </label>
      `
      : '';

    this.el.innerHTML = `
      <div class="popover-header">
        <div class="popover-title">${titleHtml}</div>
        <button type="button" class="popover-close" aria-label="Close">&times;</button>
      </div>
      <div class="popover-meta">
        <div>X: <strong>${t.x}</strong>, Z: <strong>${t.z}</strong></div>
        <div>Chunk: ${cx}, ${cz}</div>
        <div class="popover-biome">
          <span class="biome-swatch" style="background:${t.biomeColorHex}"></span>
          <span>${formatBiomeName(t.biomeName)}</span>
        </div>
      </div>
      ${yToggleHtml}
      <div class="popover-cmd-row">
        <code class="popover-cmd" title="${cmd}">${cmd}</code>
        <button type="button" class="primary popover-copy-btn">Copy /tp</button>
      </div>
      ${completedHtml}
    `;

    const closeBtn = this.el.querySelector('.popover-close') as HTMLButtonElement;
    closeBtn.addEventListener('click', () => {
      this.hide();
      this.callbacks.onClose();
    });

    const copyBtn = this.el.querySelector('.popover-copy-btn') as HTMLButtonElement;
    copyBtn.addEventListener('click', async () => {
      const ok = await copyTextToClipboard(cmd);
      copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
      window.clearTimeout(this.copyResetTimer);
      this.copyResetTimer = window.setTimeout(() => {
        copyBtn.textContent = 'Copy /tp';
      }, 1500);
    });

    this.el.querySelectorAll<HTMLButtonElement>('.ymode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.ymode as TpYMode;
        if (mode === 'tilde' || mode === 'exact') {
          this.yMode = mode;
          this.render();
        }
      });
    });

    const completedChk = this.el.querySelector('#popover-completed-chk') as HTMLInputElement | null;
    if (completedChk && t.marker) {
      const markerKey = t.marker.key;
      completedChk.addEventListener('change', () => {
        t.completed = completedChk.checked;
        this.callbacks.onToggleCompleted(markerKey, completedChk.checked);
      });
    }
  }
}

import { Dimension, MCVersion } from '../types.ts';
import { type FeatureDef, getAvailableFeatures } from '../data/structures.ts';
import { makeFeatureChipSvg } from '../map/icons.ts';

export class FilterPanel {
  private readonly container: HTMLElement;
  private readonly enabledIds: Set<string>;
  private readonly onChange: (enabledIds: ReadonlySet<string>) => void;

  private expanded = false;
  private dim: Dimension;
  private mc: MCVersion;
  private hiddenByZoom: FeatureDef[] = [];

  private toggleBtn!: HTMLButtonElement;
  private countSpan!: HTMLSpanElement;
  private zoomNotice!: HTMLSpanElement;
  private chipsContainer!: HTMLDivElement;

  constructor(
    container: HTMLElement,
    initialDim: Dimension,
    initialMc: MCVersion,
    initialEnabled: Set<string>,
    onChange: (enabledIds: ReadonlySet<string>) => void,
  ) {
    this.container = container;
    this.dim = initialDim;
    this.mc = initialMc;
    this.enabledIds = new Set(initialEnabled);
    this.onChange = onChange;

    this.buildShell();
    this.renderChips();
  }

  getEnabledIds(): ReadonlySet<string> {
    return this.enabledIds;
  }

  setContext(dim: Dimension, mc: MCVersion): void {
    if (this.dim === dim && this.mc === mc) return;
    this.dim = dim;
    this.mc = mc;
    this.renderChips();
  }

  setHiddenByZoom(hidden: FeatureDef[]): void {
    const prevNames = this.hiddenByZoom.map((f) => f.id).join(',');
    const nextNames = hidden.map((f) => f.id).join(',');
    if (prevNames === nextNames) return;
    this.hiddenByZoom = hidden;
    if (hidden.length === 0) {
      this.zoomNotice.textContent = '';
    } else {
      const names = hidden.slice(0, 3).map((f) => f.name).join(', ');
      const extra = hidden.length > 3 ? ` +${hidden.length - 3} more` : '';
      this.zoomNotice.textContent = `Zoom in to view: ${names}${extra}`;
    }
  }

  private buildShell(): void {
    this.container.innerHTML = `
      <div class="filters-header">
        <div class="filters-left">
          <button type="button" id="filters-toggle-btn" class="filters-toggle">
            Features <span id="filters-count"></span> <span id="filters-caret">&#x25BE;</span>
          </button>
          <span id="filters-zoom-notice" class="zoom-notice"></span>
        </div>
        <div class="filters-actions">
          <button type="button" id="filters-select-all">Select All</button>
          <button type="button" id="filters-deselect-all">Deselect All</button>
        </div>
      </div>
      <div id="filters-chips" class="filters-chips collapsed"></div>
    `;

    this.toggleBtn = this.container.querySelector('#filters-toggle-btn') as HTMLButtonElement;
    this.countSpan = this.container.querySelector('#filters-count') as HTMLSpanElement;
    this.zoomNotice = this.container.querySelector('#filters-zoom-notice') as HTMLSpanElement;
    this.chipsContainer = this.container.querySelector('#filters-chips') as HTMLDivElement;
    const caret = this.container.querySelector('#filters-caret') as HTMLSpanElement;

    const selectAllBtn = this.container.querySelector('#filters-select-all') as HTMLButtonElement;
    const deselectAllBtn = this.container.querySelector('#filters-deselect-all') as HTMLButtonElement;

    this.toggleBtn.addEventListener('click', () => {
      this.expanded = !this.expanded;
      this.chipsContainer.classList.toggle('collapsed', !this.expanded);
      caret.innerHTML = this.expanded ? '&#x25B4;' : '&#x25BE;';
    });

    selectAllBtn.addEventListener('click', () => {
      for (const feat of getAvailableFeatures(this.dim, this.mc)) {
        this.enabledIds.add(feat.id);
      }
      this.renderChips();
      this.onChange(this.enabledIds);
    });

    deselectAllBtn.addEventListener('click', () => {
      for (const feat of getAvailableFeatures(this.dim, this.mc)) {
        this.enabledIds.delete(feat.id);
      }
      this.renderChips();
      this.onChange(this.enabledIds);
    });
  }

  private renderChips(): void {
    const features = getAvailableFeatures(this.dim, this.mc);
    let activeCount = 0;
    this.chipsContainer.innerHTML = '';

    for (const feat of features) {
      const active = this.enabledIds.has(feat.id);
      if (active) activeCount++;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = active ? 'feature-chip active' : 'feature-chip';
      btn.dataset.featureId = feat.id;
      btn.innerHTML = `${makeFeatureChipSvg(feat)}<span>${feat.name}</span>`;
      btn.addEventListener('click', () => {
        if (this.enabledIds.has(feat.id)) {
          this.enabledIds.delete(feat.id);
        } else {
          this.enabledIds.add(feat.id);
        }
        this.renderChips();
        this.onChange(this.enabledIds);
      });
      this.chipsContainer.appendChild(btn);
    }

    this.countSpan.textContent = `(${activeCount}/${features.length})`;
  }
}

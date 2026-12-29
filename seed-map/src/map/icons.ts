import type { FeatureDef } from '../data/structures.ts';

/**
 * Draw a crisp, high-contrast structure marker badge on Canvas 2D.
 */
export function drawMarkerBadge(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  feature: FeatureDef,
  dimmed = false,
): void {
  const radius = 11;
  ctx.save();
  if (dimmed) {
    ctx.globalAlpha = 0.4;
  }

  // Drop shadow for legibility over bright biomes (snow, desert, cherry grove)
  ctx.beginPath();
  ctx.arc(sx, sy + 1, radius + 1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fill();

  // Main badge body
  ctx.beginPath();
  if (feature.kind === 'spawn') {
    // Diamond shape for World Spawn
    ctx.moveTo(sx, sy - radius - 2);
    ctx.lineTo(sx + radius + 2, sy);
    ctx.lineTo(sx, sy + radius + 2);
    ctx.lineTo(sx - radius - 2, sy);
    ctx.closePath();
  } else {
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  }
  ctx.fillStyle = feature.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = feature.borderColor;
  ctx.stroke();

  // Short crisp label
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 9px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(feature.shortLabel, sx, sy + 0.5);

  ctx.restore();
}

/**
 * Generate an inline SVG icon string matching the Canvas badge for filter chips.
 */
export function makeFeatureChipSvg(feature: FeatureDef): string {
  const shape =
    feature.kind === 'spawn'
      ? `<polygon points="12,1 23,12 12,23 1,12" fill="${feature.color}" stroke="${feature.borderColor}" stroke-width="2" />`
      : `<circle cx="12" cy="12" r="10" fill="${feature.color}" stroke="${feature.borderColor}" stroke-width="2" />`;

  return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">${shape}<text x="12" y="15" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700" font-family="system-ui, sans-serif">${feature.shortLabel}</text></svg>`;
}

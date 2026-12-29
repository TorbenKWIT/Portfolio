import type { FeatureDef } from '../data/structures.ts';

/**
 * Crisp 24x24 Minecraft-inspired structure SVG bodies (inner elements).
 * Each icon is designed to read clearly at 20-26px over any biome color.
 */
const ICON_BODY: Record<string, string> = {
  // World Spawn: Minecraft Compass
  spawn: `
    <circle cx="12" cy="12" r="10.5" fill="#181b22" stroke="#d4d8e2" stroke-width="2"/>
    <circle cx="12" cy="12" r="8" fill="#2c3342"/>
    <polygon points="12,4 14.8,12 12,13.5 9.2,12" fill="#ef4444"/>
    <polygon points="12,20 14.8,12 12,10.5 9.2,12" fill="#e2e8f0"/>
    <circle cx="12" cy="12" r="1.8" fill="#111827"/>
  `,

  // Slime Chunks: Classic Minecraft Slime face
  slime: `
    <rect x="2" y="2" width="20" height="20" rx="3" fill="#4ade80" stroke="#14532d" stroke-width="2"/>
    <rect x="4" y="4" width="16" height="16" rx="1.5" fill="#86efac" opacity="0.45"/>
    <rect x="6" y="7" width="4" height="4" fill="#14532d"/>
    <rect x="14" y="7" width="4" height="4" fill="#14532d"/>
    <rect x="12" y="13" width="3" height="3" fill="#14532d"/>
  `,

  // Village: Oak & Cobblestone Minecraft house
  village: `
    <polygon points="12,2 22,10 20,11.5 12,5 4,11.5 2,10" fill="#7c4a1d" stroke="#291709" stroke-width="1.2"/>
    <polygon points="12,5 20,11.5 20,21 4,21 4,11.5" fill="#c79b63" stroke="#3b2310" stroke-width="1.4"/>
    <rect x="4" y="15" width="16" height="6" fill="#8c929c"/>
    <rect x="4" y="10" width="2.2" height="11" fill="#5c3818"/>
    <rect x="17.8" y="10" width="2.2" height="11" fill="#5c3818"/>
    <rect x="10" y="13.5" width="4" height="7.5" fill="#5c3818"/>
    <rect x="6.8" y="10.5" width="2.8" height="2.8" fill="#fef08a"/>
    <rect x="14.4" y="10.5" width="2.8" height="2.8" fill="#fef08a"/>
  `,

  // Stronghold: Eye of Ender
  stronghold: `
    <circle cx="12" cy="12" r="10" fill="#0d5c4e" stroke="#042f2e" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="7.2" fill="#14b8a6"/>
    <ellipse cx="12" cy="12" rx="4.8" ry="5.5" fill="#a3e635"/>
    <rect x="10.6" y="7.5" width="2.8" height="9" rx="1" fill="#052e16"/>
    <rect x="8.5" y="7.5" width="2" height="2" fill="#ecfdf5"/>
  `,

  // Ancient City: Reinforced Deepslate Warden Portal
  ancient_city: `
    <rect x="2" y="4" width="20" height="17" rx="2" fill="#1e293b" stroke="#020617" stroke-width="1.6"/>
    <rect x="4" y="6" width="16" height="13" fill="#334155"/>
    <rect x="6.5" y="8.5" width="11" height="8.5" fill="#083344"/>
    <rect x="8" y="10" width="8" height="6" fill="#06b6d4"/>
    <rect x="10" y="11.5" width="4" height="3.5" fill="#67e8f9"/>
    <rect x="4" y="4" width="3" height="2" fill="#22d3ee"/>
    <rect x="17" y="4" width="3" height="2" fill="#22d3ee"/>
    <rect x="10" y="19" width="4" height="2" fill="#22d3ee"/>
  `,

  // Trial Chambers: Copper Trial Spawner block
  trial_chambers: `
    <rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="#c25928" stroke="#431407" stroke-width="1.8"/>
    <rect x="5" y="5" width="14" height="14" fill="#2d9c8e"/>
    <rect x="7" y="7" width="10" height="10" fill="#1c1917"/>
    <rect x="9" y="9" width="6" height="6" fill="#f97316"/>
    <rect x="10.5" y="10.5" width="3" height="3" fill="#fef08a"/>
    <rect x="5" y="11" width="14" height="2" fill="#c25928" opacity="0.7"/>
    <rect x="11" y="5" width="2" height="14" fill="#c25928" opacity="0.7"/>
  `,

  // Woodland Mansion: Dark Oak Mansion
  mansion: `
    <polygon points="12,3 22.5,9.5 1.5,9.5" fill="#3b2314" stroke="#1a0f08" stroke-width="1.2"/>
    <rect x="3" y="9.5" width="18" height="11.5" fill="#54331d" stroke="#1a0f08" stroke-width="1.4"/>
    <rect x="3" y="16.5" width="18" height="4.5" fill="#737780"/>
    <rect x="5" y="11.5" width="2.8" height="3" fill="#fde047"/>
    <rect x="10.6" y="11.5" width="2.8" height="3" fill="#fde047"/>
    <rect x="16.2" y="11.5" width="2.8" height="3" fill="#fde047"/>
    <rect x="10.5" y="16.5" width="3" height="4.5" fill="#291709"/>
  `,

  // Ocean Monument: Stepped Prismarine Pyramid
  monument: `
    <polygon points="12,3 22,19 2,19" fill="#0e7490" stroke="#083344" stroke-width="1.6"/>
    <rect x="5" y="13" width="14" height="7" fill="#155e75"/>
    <rect x="2.5" y="16" width="19" height="4.5" fill="#0891b2" stroke="#083344" stroke-width="1.2"/>
    <rect x="8.5" y="9" width="7" height="4" fill="#22d3ee"/>
    <rect x="10" y="14.5" width="4" height="6" fill="#082f49"/>
    <rect x="10.8" y="11" width="2.4" height="2" fill="#e0f2fe"/>
  `,

  // Pillager Outpost: Watchtower with Illager Banner
  outpost: `
    <rect x="6" y="4" width="12" height="4" fill="#44403c" stroke="#1c1917" stroke-width="1.2"/>
    <rect x="6" y="2.5" width="2.5" height="2.5" fill="#57534e"/>
    <rect x="10.75" y="2.5" width="2.5" height="2.5" fill="#57534e"/>
    <rect x="15.5" y="2.5" width="2.5" height="2.5" fill="#57534e"/>
    <rect x="7.5" y="8" width="9" height="13" fill="#6b4423" stroke="#1c1917" stroke-width="1.3"/>
    <rect x="10" y="9.5" width="4" height="7" fill="#e5e7eb"/>
    <rect x="10.5" y="11" width="3" height="1.5" fill="#374151"/>
    <rect x="11" y="13.5" width="2" height="2" fill="#111827"/>
  `,

  // Desert Pyramid: Sandstone Temple with twin towers
  desert_pyramid: `
    <polygon points="12,5 20,19 4,19" fill="#e6c88c" stroke="#785622" stroke-width="1.4"/>
    <rect x="2.5" y="10" width="4.5" height="10" fill="#dfc082" stroke="#785622" stroke-width="1.3"/>
    <rect x="17" y="10" width="4.5" height="10" fill="#dfc082" stroke="#785622" stroke-width="1.3"/>
    <rect x="3.5" y="12.5" width="2.5" height="2" fill="#ea580c"/>
    <rect x="18" y="12.5" width="2.5" height="2" fill="#ea580c"/>
    <rect x="10.5" y="14" width="3" height="6" fill="#451a03"/>
    <rect x="10.8" y="9.5" width="2.4" height="2.4" fill="#ea580c"/>
  `,

  // Jungle Temple: Mossy Cobblestone Pyramid
  jungle_temple: `
    <rect x="3" y="14" width="18" height="7" fill="#6b7280" stroke="#1f2937" stroke-width="1.4"/>
    <rect x="5.5" y="9" width="13" height="5" fill="#737b86" stroke="#1f2937" stroke-width="1.3"/>
    <rect x="8.5" y="5" width="7" height="4" fill="#828a94" stroke="#1f2937" stroke-width="1.2"/>
    <rect x="4" y="15" width="3" height="3" fill="#22c55e"/>
    <rect x="16" y="14" width="3" height="4" fill="#16a34a"/>
    <rect x="7" y="10" width="2.5" height="2.5" fill="#22c55e"/>
    <rect x="14" y="6" width="2" height="3" fill="#15803d"/>
    <rect x="10" y="15.5" width="4" height="5.5" fill="#111827"/>
  `,

  // Swamp Hut: Witch Hut on stilts
  swamp_hut: `
    <rect x="5" y="15" width="2" height="6.5" fill="#3f2713"/>
    <rect x="17" y="15" width="2" height="6.5" fill="#3f2713"/>
    <polygon points="12,3 21.5,10 2.5,10" fill="#4c2c15" stroke="#1c1108" stroke-width="1.3"/>
    <rect x="4.5" y="9.5" width="15" height="7" fill="#6b4423" stroke="#1c1108" stroke-width="1.3"/>
    <rect x="10" y="11" width="4" height="3.5" fill="#a855f7"/>
    <rect x="11" y="12" width="2" height="1.5" fill="#e9d5ff"/>
    <rect x="2" y="20" width="20" height="2" fill="#15803d" opacity="0.8"/>
  `,

  // Igloo: Snow Dome
  igloo: `
    <path d="M 3,19 A 9,9 0 0 1 21,19 Z" fill="#f1f5f9" stroke="#334155" stroke-width="1.6"/>
    <path d="M 5,19 A 7,7 0 0 1 19,19" fill="none" stroke="#bae6fd" stroke-width="1.2"/>
    <path d="M 9,19 L 9,14.5 A 3,3 0 0 1 15,14.5 L 15,19 Z" fill="#0f172a"/>
    <rect x="11" y="15" width="2" height="2.2" fill="#fbbf24"/>
  `,

  // Ruined Portal (Overworld & Nether): Broken Obsidian Portal with purple glow
  ruined_portal: `
    <rect x="4" y="18" width="16" height="3.5" fill="#991b1b" stroke="#290b0b" stroke-width="1.2"/>
    <rect x="5" y="5" width="3.5" height="13.5" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="15.5" y="8" width="3.5" height="10.5" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="5" y="4" width="9.5" height="3.2" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="15.5" y="4.5" width="3.2" height="3.2" fill="#facc15" stroke="#713f12" stroke-width="1"/>
    <rect x="8.8" y="7.5" width="6.4" height="10.5" fill="#a855f7" opacity="0.85"/>
    <rect x="10.5" y="9.5" width="3" height="6.5" fill="#e9d5ff" opacity="0.8"/>
  `,
  ruined_portal_nether: `
    <rect x="4" y="18" width="16" height="3.5" fill="#991b1b" stroke="#290b0b" stroke-width="1.2"/>
    <rect x="5" y="5" width="3.5" height="13.5" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="15.5" y="8" width="3.5" height="10.5" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="5" y="4" width="9.5" height="3.2" fill="#1e1b4b" stroke="#09071a" stroke-width="1.2"/>
    <rect x="15.5" y="4.5" width="3.2" height="3.2" fill="#facc15" stroke="#713f12" stroke-width="1"/>
    <rect x="8.8" y="7.5" width="6.4" height="10.5" fill="#a855f7" opacity="0.85"/>
    <rect x="10.5" y="9.5" width="3" height="6.5" fill="#e9d5ff" opacity="0.8"/>
  `,

  // Shipwreck: Wooden ship hull & sail
  shipwreck: `
    <rect x="11" y="3" width="2" height="12" fill="#5c3818"/>
    <polygon points="13,4 20,9 13,12" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
    <polygon points="3,14 21,14 18,20 6,20" fill="#854d0e" stroke="#291709" stroke-width="1.5"/>
    <rect x="5" y="15.5" width="14" height="1.8" fill="#a16207"/>
  `,

  // Ocean Ruin: Underwater stone brick arch + sea lantern
  ocean_ruin: `
    <rect x="4" y="8" width="4" height="12" fill="#64748b" stroke="#0f172a" stroke-width="1.3"/>
    <rect x="16" y="10" width="4" height="10" fill="#64748b" stroke="#0f172a" stroke-width="1.3"/>
    <rect x="4" y="7" width="12" height="3.5" fill="#475569" stroke="#0f172a" stroke-width="1.2"/>
    <rect x="9.5" y="13.5" width="5" height="5" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>
    <rect x="11" y="15" width="2" height="2" fill="#e0f2fe"/>
  `,

  // Buried Treasure: Minecraft Chest
  treasure: `
    <rect x="3" y="5" width="18" height="15" rx="2" fill="#b45309" stroke="#291709" stroke-width="1.6"/>
    <rect x="3" y="10" width="18" height="2.2" fill="#291709"/>
    <rect x="10.2" y="9" width="3.6" height="5" rx="0.6" fill="#e5e7eb" stroke="#1f2937" stroke-width="1"/>
    <rect x="5" y="7" width="14" height="1.8" fill="#f59e0b" opacity="0.65"/>
  `,

  // Trail Ruins: Terracotta & Archaeology Pot
  trail_ruins: `
    <rect x="5" y="14" width="14" height="7" fill="#b45309" stroke="#451a03" stroke-width="1.4"/>
    <rect x="7" y="9" width="10" height="5" fill="#d97706" stroke="#451a03" stroke-width="1.3"/>
    <rect x="9" y="5" width="6" height="4" fill="#0d9488" stroke="#134e4a" stroke-width="1.2"/>
    <rect x="6.5" y="15.5" width="3" height="3" fill="#0ea5e9"/>
    <rect x="14.5" y="15.5" width="3" height="3" fill="#facc15"/>
  `,

  // Mineshaft: Oak beams & iron rail
  mineshaft: `
    <rect x="3" y="4" width="18" height="17" rx="2" fill="#1f2937" stroke="#090d14" stroke-width="1.4"/>
    <rect x="5" y="5" width="3" height="15" fill="#92400e"/>
    <rect x="16" y="5" width="3" height="15" fill="#92400e"/>
    <rect x="4" y="5" width="16" height="3" fill="#b45309"/>
    <line x1="9.5" y1="11" x2="8.5" y2="20" stroke="#cbd5e1" stroke-width="1.8"/>
    <line x1="14.5" y1="11" x2="15.5" y2="20" stroke="#cbd5e1" stroke-width="1.8"/>
    <line x1="9" y1="14" x2="15" y2="14" stroke="#92400e" stroke-width="1.5"/>
    <line x1="8.5" y1="17.5" x2="15.5" y2="17.5" stroke="#92400e" stroke-width="1.5"/>
  `,

  // Nether Fortress: Nether Brick Castle Towers
  fortress: `
    <rect x="3" y="4" width="6" height="17" fill="#5c1d24" stroke="#1f070a" stroke-width="1.4"/>
    <rect x="15" y="4" width="6" height="17" fill="#5c1d24" stroke="#1f070a" stroke-width="1.4"/>
    <rect x="8" y="9" width="8" height="7" fill="#7f1d1d" stroke="#1f070a" stroke-width="1.3"/>
    <rect x="9.5" y="13" width="5" height="8" fill="#18080a"/>
    <rect x="4.5" y="7" width="3" height="3" fill="#fb923c"/>
    <rect x="16.5" y="7" width="3" height="3" fill="#fb923c"/>
  `,

  // Bastion Remnant: Gilded Blackstone with Piglin Gold Crest
  bastion: `
    <rect x="3" y="4" width="18" height="17" rx="1.5" fill="#27272a" stroke="#09090b" stroke-width="1.6"/>
    <rect x="5" y="6" width="14" height="13" fill="#3f3f46"/>
    <rect x="7" y="9" width="10" height="7" rx="1" fill="#facc15"/>
    <rect x="9" y="11" width="2" height="3" fill="#27272a"/>
    <rect x="13" y="11" width="2" height="3" fill="#27272a"/>
    <rect x="5" y="6" width="2" height="2" fill="#facc15"/>
    <rect x="17" y="6" width="2" height="2" fill="#facc15"/>
  `,

  // End City: Purpur & End Stone Spire Tower
  end_city: `
    <polygon points="12,2 18,7 6,7" fill="#a855f7" stroke="#3b0764" stroke-width="1.3"/>
    <rect x="7" y="7" width="10" height="14" fill="#c084fc" stroke="#3b0764" stroke-width="1.4"/>
    <rect x="9" y="10" width="6" height="4" fill="#fef08a"/>
    <rect x="10.5" y="16" width="3" height="5" fill="#4c1d95"/>
    <rect x="5" y="7" width="2.5" height="4" fill="#d946ef"/>
    <rect x="16.5" y="7" width="2.5" height="4" fill="#d946ef"/>
  `,
};

const imageCache = new Map<string, HTMLImageElement>();
const readyCallbacks = new Map<string, Set<() => void>>();

function buildSvgMarkup(feature: FeatureDef, size: number): string {
  const body =
    ICON_BODY[feature.id] ??
    `<circle cx="12" cy="12" r="10" fill="${feature.color}" stroke="${feature.borderColor}" stroke-width="2" />`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

function getCachedIconImage(feature: FeatureDef, onReady?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(feature.id);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) {
      return existing;
    }
    if (onReady) {
      let cbs = readyCallbacks.get(feature.id);
      if (!cbs) {
        cbs = new Set();
        readyCallbacks.set(feature.id, cbs);
      }
      cbs.add(onReady);
    }
    return null;
  }

  const img = new Image();
  if (onReady) {
    readyCallbacks.set(feature.id, new Set([onReady]));
  }
  img.onload = () => {
    const cbs = readyCallbacks.get(feature.id);
    if (cbs) {
      for (const cb of cbs) cb();
      readyCallbacks.delete(feature.id);
    }
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildSvgMarkup(feature, 28))}`;
  imageCache.set(feature.id, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Draw a crisp Minecraft-styled structure icon on Canvas 2D with a subtle dark halo
 * so it stays legible over any biome color.
 */
export function drawMarkerBadge(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  feature: FeatureDef,
  dimmed = false,
  onReady?: () => void,
): void {
  const size = feature.kind === 'spawn' ? 24 : 23;
  const half = size * 0.5;

  ctx.save();
  if (dimmed) {
    ctx.globalAlpha = 0.38;
  }

  // Subtle dark shadow behind icon for contrast against snow/sand/bright biomes
  ctx.beginPath();
  ctx.arc(sx, sy + 1, half + 1.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  const img = getCachedIconImage(feature, onReady);
  if (img) {
    ctx.drawImage(img, Math.round(sx - half), Math.round(sy - half), size, size);
  } else {
    // Brief fallback circle while data-URI SVG decodes (~1-2ms on first frame)
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fillStyle = feature.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = feature.borderColor;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Generate an inline SVG icon string matching the Canvas structure icon for filter chips & popovers.
 */
export function makeFeatureChipSvg(feature: FeatureDef): string {
  return buildSvgMarkup(feature, 20);
}

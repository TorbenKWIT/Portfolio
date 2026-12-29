import { describe, expect, it } from 'vitest';
import { Camera, blockToChunk, blockToRegion, pickTileScale } from '../src/map/camera.ts';

describe('camera & coordinate math', () => {
  it('converts negative and positive block coords to chunks and regions accurately', () => {
    expect(blockToChunk(0)).toBe(0);
    expect(blockToChunk(15)).toBe(0);
    expect(blockToChunk(16)).toBe(1);
    expect(blockToChunk(-1)).toBe(-1);
    expect(blockToChunk(-16)).toBe(-1);
    expect(blockToChunk(-17)).toBe(-2);

    expect(blockToRegion(0)).toBe(0);
    expect(blockToRegion(511)).toBe(0);
    expect(blockToRegion(512)).toBe(1);
    expect(blockToRegion(-1)).toBe(-1);
    expect(blockToRegion(-512)).toBe(-1);
    expect(blockToRegion(-513)).toBe(-2);
  });

  it('round-trips worldToScreen and screenToWorld', () => {
    const cam = new Camera(-128, 256, 4);
    const { sx, sy } = cam.worldToScreen(512, -1024, 800, 600);
    const back = cam.screenToWorld(sx, sy, 800, 600);
    expect(back.wx).toBeCloseTo(512, 6);
    expect(back.wz).toBeCloseTo(-1024, 6);
  });

  it('keeps the world point under the cursor pinned during zoomAt', () => {
    const cam = new Camera(100, -200, 8);
    const cursorX = 275;
    const cursorY = 410;
    const before = cam.screenToWorld(cursorX, cursorY, 1000, 800);

    const changed = cam.zoomAt(0.5, cursorX, cursorY, 1000, 800);
    expect(changed).toBe(true);

    const after = cam.screenToWorld(cursorX, cursorY, 1000, 800);
    expect(after.wx).toBeCloseTo(before.wx, 6);
    expect(after.wz).toBeCloseTo(before.wz, 6);
  });

  it('picks appropriate cubiomes tile scales across zoom levels', () => {
    expect(pickTileScale(0.5)).toBe(1);
    expect(pickTileScale(4)).toBe(4);
    expect(pickTileScale(16)).toBe(16);
    expect(pickTileScale(64)).toBe(64);
    expect(pickTileScale(128)).toBe(256);
  });
});

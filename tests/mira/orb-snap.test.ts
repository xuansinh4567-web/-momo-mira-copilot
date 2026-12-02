import { describe, expect, it } from 'vitest';
import {
  clampOrbPosition,
  getOrbBounds,
  MIRA_ORB_SIZE,
  snapOrbToEdgeOrCorner,
} from '@/lib/mira/orb-snap';

const PHONE_W = 406;
const PHONE_H = 837;

describe('orb-snap (Apple AssistiveTouch edge/corner snapping)', () => {
  it('computes expected desktop iPhone bounds above bottom nav', () => {
    const bounds = getOrbBounds({ maxW: PHONE_W, maxH: PHONE_H, reserveBottomNav: true });
    expect(bounds.minX).toBe(14);
    expect(bounds.maxX).toBe(PHONE_W - MIRA_ORB_SIZE - 14); // 338
    expect(bounds.minY).toBe(14);
    expect(bounds.safeMaxY).toBe(653);
  });

  it('snaps center-right drops to the right edge at current Y', () => {
    const snapped = snapOrbToEdgeOrCorner({
      pos: { x: 205, y: 340 },
      maxW: PHONE_W,
      maxH: PHONE_H,
    });
    expect(snapped).toEqual({ x: 338, y: 340 });
  });

  it('snaps center-left drops to the left edge at current Y', () => {
    const snapped = snapOrbToEdgeOrCorner({
      pos: { x: 145, y: 340 },
      maxW: PHONE_W,
      maxH: PHONE_H,
    });
    expect(snapped).toEqual({ x: 14, y: 340 });
  });

  it('magnetizes near corners to exact top-left, top-right, bottom-left, bottom-right corners', () => {
    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 40, y: 50 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 14, y: 14 });

    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 310, y: 45 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 338, y: 14 });

    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 45, y: 625 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 14, y: 653 });

    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 308, y: 710 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 338, y: 653 });
  });

  it('snaps top-middle releases to top edge and bottom-middle releases cleanly above bottom nav', () => {
    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 175, y: 32 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 175, y: 14 });

    expect(
      snapOrbToEdgeOrCorner({ pos: { x: 175, y: 635 }, maxW: PHONE_W, maxH: PHONE_H })
    ).toEqual({ x: 175, y: 653 });
  });

  it('supports gentle horizontal flick inertia toward target edge', () => {
    // Slightly right of center (x=185) but briskly flicked left (vx=-0.7) -> snaps left
    const snappedLeft = snapOrbToEdgeOrCorner({
      pos: { x: 185, y: 360 },
      vx: -0.7,
      maxW: PHONE_W,
      maxH: PHONE_H,
    });
    expect(snappedLeft.x).toBe(14);
  });

  it('clamps out-of-bounds positions safely', () => {
    expect(clampOrbPosition({ x: -100, y: 9999 }, PHONE_W, PHONE_H)).toEqual({
      x: 14,
      y: 745,
    });
  });
});

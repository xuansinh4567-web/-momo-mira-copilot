export interface OrbPoint {
  x: number;
  y: number;
}

export const MIRA_ORB_SIZE = 54;
export const MIRA_ORB_HEIGHT = 80;
export const MIRA_ORB_MARGIN_X = 14;
export const MIRA_ORB_TOP_MARGIN = 14;
export const MIRA_ORB_BOTTOM_MARGIN = 12;
export const MIRA_ORB_NAV_CLEARANCE = 96 + 8; // Chừa thanh điều hướng dưới + nút QR nổi
export const MIRA_CORNER_MAGNET_PX = 46;

export function getOrbBounds({
  maxW,
  maxH,
  reserveBottomNav = true,
  orbSize = MIRA_ORB_SIZE,
  orbHeight = MIRA_ORB_HEIGHT,
}: {
  maxW: number;
  maxH: number;
  reserveBottomNav?: boolean;
  orbSize?: number;
  orbHeight?: number;
}) {
  const minX = MIRA_ORB_MARGIN_X;
  const maxX = Math.max(minX, maxW - orbSize - MIRA_ORB_MARGIN_X);
  const minY = MIRA_ORB_TOP_MARGIN;
  const rawMaxY = Math.max(minY, maxH - orbHeight - MIRA_ORB_BOTTOM_MARGIN);
  const safeMaxY = reserveBottomNav
    ? Math.max(minY, maxH - orbHeight - MIRA_ORB_NAV_CLEARANCE)
    : rawMaxY;

  return { minX, maxX, minY, rawMaxY, safeMaxY };
}

export function clampOrbPosition(
  pos: OrbPoint,
  maxW: number,
  maxH: number,
  orbSize = MIRA_ORB_SIZE,
  orbHeight = MIRA_ORB_HEIGHT
): OrbPoint {
  const { minX, maxX, minY, rawMaxY } = getOrbBounds({
    maxW,
    maxH,
    reserveBottomNav: false,
    orbSize,
    orbHeight,
  });

  return {
    x: Math.min(Math.max(minX, pos.x), maxX),
    y: Math.min(Math.max(minY, pos.y), rawMaxY),
  };
}

/**
 * Tự động hít nút MIRA về cạnh hoặc góc gần nhất kiểu Apple AssistiveTouch
 * nếu người dùng thả ở khoảng giữa màn hình (hỗ trợ cả lực vẩy nhẹ theo vận tốc).
 */
export function snapOrbToEdgeOrCorner({
  pos,
  vx = 0,
  vy = 0,
  maxW,
  maxH,
  reserveBottomNav = true,
  orbSize = MIRA_ORB_SIZE,
  orbHeight = MIRA_ORB_HEIGHT,
}: {
  pos: OrbPoint;
  vx?: number;
  vy?: number;
  maxW: number;
  maxH: number;
  reserveBottomNav?: boolean;
  orbSize?: number;
  orbHeight?: number;
}): OrbPoint {
  const { minX, maxX, minY, safeMaxY } = getOrbBounds({
    maxW,
    maxH,
    reserveBottomNav,
    orbSize,
    orbHeight,
  });

  // Cộng nhẹ quán tính khi người dùng hất tay (giống gia tốc vẩy của iOS AssistiveTouch)
  const clampedVx = Math.max(-0.85, Math.min(0.85, vx));
  const clampedVy = Math.max(-0.85, Math.min(0.85, vy));
  const projectedX = Math.min(Math.max(minX, pos.x + clampedVx * 75), maxX);
  const projectedY = Math.min(Math.max(minY, pos.y + clampedVy * 75), safeMaxY);

  const dLeft = projectedX - minX;
  const dRight = maxX - projectedX;
  const dTop = projectedY - minY;
  const dBottom = safeMaxY - projectedY;
  const minDist = Math.min(dLeft, dRight, dTop, dBottom);

  // Hít vào cạnh trái / phải và tự hút vào góc nếu gần mép trên hoặc dưới
  if (minDist === dLeft || minDist === dRight) {
    const snapX = dRight <= dLeft ? maxX : minX;
    let snapY = projectedY;
    if (dTop <= MIRA_CORNER_MAGNET_PX) {
      snapY = minY;
    } else if (dBottom <= MIRA_CORNER_MAGNET_PX) {
      snapY = safeMaxY;
    }
    return { x: Math.round(snapX), y: Math.round(snapY) };
  }

  // Hít vào cạnh trên / dưới và tự hút vào góc nếu gần mép trái hoặc phải
  const snapY = dTop <= dBottom ? minY : safeMaxY;
  let snapX = projectedX;
  if (dLeft <= MIRA_CORNER_MAGNET_PX) {
    snapX = minX;
  } else if (dRight <= MIRA_CORNER_MAGNET_PX) {
    snapX = maxX;
  }
  return { x: Math.round(snapX), y: Math.round(snapY) };
}

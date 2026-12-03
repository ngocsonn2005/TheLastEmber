export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.hypot(dx, dy);
}

export function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x1 === x2 ? 0 : x2 - x1);
}

export function xpForLevel(level) {
  return Math.floor(80 * Math.pow(1.35, level - 1));
}

export function isTouchDevice() {
  return (
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0)
  );
}

export function drawPixelPanel(graphics, x, y, w, h, bgColor = 0x0e1222, borderColor = 0xc89232, alpha = 0.95) {
  graphics.clear();
  // Outer drop shadow
  graphics.fillStyle(0x04060c, 0.75);
  graphics.fillRect(x + 4, y + 4, w, h);

  // Main dark panel body + lower gradient depth
  graphics.fillStyle(bgColor, alpha);
  graphics.fillRect(x, y, w, h);
  graphics.fillStyle(0x080b14, 0.35);
  graphics.fillRect(x + 4, y + Math.floor(h * 0.55), w - 8, Math.floor(h * 0.45) - 4);

  // Outer shadow border, gold frame, inner bevel
  graphics.lineStyle(2, 0x2b1d12, 1);
  graphics.strokeRect(x - 1, y - 1, w + 2, h + 2);
  graphics.lineStyle(2, borderColor, 1);
  graphics.strokeRect(x, y, w, h);
  graphics.lineStyle(1, 0xffd166, 0.35);
  graphics.strokeRect(x + 2, y + 2, w - 4, h - 4);
  graphics.lineStyle(1, 0x262f4a, 0.9);
  graphics.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Ornate corner clasps
  const drawCorner = (cx, cy) => {
    graphics.fillStyle(borderColor, 1);
    graphics.fillRect(cx - 3, cy - 3, 6, 6);
    graphics.fillStyle(0xffe082, 1);
    graphics.fillRect(cx - 1, cy - 1, 2, 2);
  };
  drawCorner(x + 3, y + 3);
  drawCorner(x + w - 3, y + 3);
  drawCorner(x + 3, y + h - 3);
  drawCorner(x + w - 3, y + h - 3);
}

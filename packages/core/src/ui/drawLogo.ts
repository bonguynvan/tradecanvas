import type { CellImage } from '../finance/ImageStore.js';

/** The plate under a logo: white, as the page most logos are drawn for, whatever it is drawn over. */
const LOGO_PLATE = '#FFFFFF';

/**
 * A logo on its plate, a square of `side` px with corners `corner` px round
 * (half the side makes a disc): the picture whole inside it, whatever its shape.
 */
export function drawLogo(ctx: CanvasRenderingContext2D, image: CellImage, x: number, y: number, side: number, corner: number): void {
  const radius = Math.min(corner, side / 2);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + side, y, x + side, y + side, radius);
  ctx.arcTo(x + side, y + side, x, y + side, radius);
  ctx.arcTo(x, y + side, x, y, radius);
  ctx.arcTo(x, y, x + side, y, radius);
  ctx.closePath();
  ctx.fillStyle = LOGO_PLATE;
  ctx.fill();
  ctx.clip();
  const scale = Math.min(side / image.width, side / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.drawImage(image.source, x + (side - width) / 2, y + (side - height) / 2, width, height);
  ctx.restore();
}

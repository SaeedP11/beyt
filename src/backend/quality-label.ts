/** Heights that qualities are named after. */
const STANDARD_HEIGHTS = [144, 240, 360, 480, 540, 720, 1080, 1440, 2160, 4320];

/** A stream's quality, as its playlist describes it. */
interface StreamQuality {
  name?: string;
  width?: number;
  height?: number;
}

/** The standard quality in the playlist's own name ("1080p"), if it is one. */
function namedHeight(name = ""): number | undefined {
  const height = Number(/^\s*(\d+)p\s*$/i.exec(name)?.[1]);
  return STANDARD_HEIGHTS.includes(height) ? height : undefined;
}

/**
 * The standard quality closest to a picture's size. A wide film has no black
 * bars and is less high than its quality: 1920x804 is 1080p. So the size counts
 * as the 16:9 frame that the picture fits in, upright pictures turned over.
 */
function closestHeight(width: number, height: number): number {
  const frame = width > 0 ? Math.max(Math.min(width, height), (Math.max(width, height) * 9) / 16) : height;
  const distance = (standard: number) => Math.abs(Math.log(standard / frame));
  return STANDARD_HEIGHTS.reduce((best, h) => (distance(h) < distance(best) ? h : best));
}

/** What viewers call a quality ("1080p"); undefined when its size is unknown. */
export function qualityLabel({ name, width = 0, height = 0 }: StreamQuality): string | undefined {
  const standard = namedHeight(name) ?? (height > 0 ? closestHeight(width, height) : undefined);
  return standard ? `${standard}p` : undefined;
}

/** The hue, in degrees, that stands for the part at `path`. */
function hueOf(path: string): number {
  let hash = 0;
  for (const c of path) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return hash % 360;
}

/** The colour that marks the part at `path` wherever it is drawn. */
export function colour(path: string): string {
  return `hsl(${hueOf(path)} 62% 50%)`;
}

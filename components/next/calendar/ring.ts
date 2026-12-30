/** A pen ring that looks drawn by hand, and the same every time for the same day. */

function random(seed: string): () => number {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

/** SVG path inside a 40 x 40 box. One loop for each time it happened, up to 4. */
export function ringPath(seed: string, times: number): string {
  const next = random(seed);
  const loops = Math.min(4, Math.max(1, times));
  const start = -2.4 + next() * 0.7;
  const steps = loops * 12 + 2;
  const points: [number, number][] = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = start + (step / 12) * Math.PI * 2;
    const grow = (step / steps) * loops * 0.7;
    const wobble = (next() - 0.5) * 1.5;
    points.push([20 + Math.cos(angle) * (15 + grow + wobble), 20 + Math.sin(angle) * (13.4 + grow + wobble)]);
  }
  let path = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const [x, y] = points[index];
    const [nextX, nextY] = points[index + 1];
    path += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nextX) / 2).toFixed(1)} ${((y + nextY) / 2).toFixed(1)}`;
  }
  return path;
}

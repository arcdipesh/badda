export type Look = 'clean' | 'print' | 'photo';

interface Picture { data: Uint8ClampedArray; width: number; height: number }

/** One gentle curve of light over the whole page, fitted to the paper and not to what is on it. */
function overallLight(plane: Float32Array, cols: number, rows: number): Float32Array {
  const terms = (i: number) => {
    const x = ((i % cols) / Math.max(1, cols - 1)) * 2 - 1, y = (Math.floor(i / cols) / Math.max(1, rows - 1)) * 2 - 1;
    return [1, x, y, x * y, x * x, y * y];
  };
  let fit = new Float32Array(plane.length).fill([...plane].sort((p, q) => p - q)[Math.floor(plane.length * 0.8)]!);
  for (let round = 0; round < 6; round++) {
    // Least squares over the cells that look like paper so far, held steady by a small pull towards zero.
    const table = Array.from({ length: 6 }, (_, k) => Array.from({ length: 7 }, (__, m) => (k === m && k > 0 ? plane.length * 0.01 : 0)));
    plane.forEach((value, i) => {
      if (value < fit[i]! * 0.93) return;
      const t = terms(i);
      for (let k = 0; k < 6; k++) {
        for (let m = 0; m < 6; m++) table[k]![m]! += t[k]! * t[m]!;
        table[k]![6]! += t[k]! * value;
      }
    });
    for (let k = 0; k < 6; k++) {
      const row = table[k]!;
      if (Math.abs(row[k]!) < 1e-6) return fit;
      for (const other of table) {
        if (other === row) continue;
        const share = other[k]! / row[k]!;
        for (let m = k; m < 7; m++) other[m]! -= share * row[m]!;
      }
    }
    const weights = table.map((row, k) => row[6]! / row[k]!);
    fit = fit.map((_, i) => Math.max(1, terms(i).reduce((sum, t, k) => sum + t * weights[k]!, 0)));
  }
  return fit;
}

/** How bright blank paper is around each spot, on a coarse grid. */
function paperLight({ data, width, height }: Picture, keepPictures: boolean) {
  const cell = Math.max(8, Math.round(Math.max(width, height) / 40));
  const cols = Math.ceil(width / cell), rows = Math.ceil(height / cell);
  const grid = [0, 1, 2].map(() => new Float32Array(cols * rows));
  const step = Math.max(1, Math.floor(cell / 12));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const spots: number[] = [];
      for (let y = r * cell; y < Math.min(height, (r + 1) * cell); y += step) {
        for (let x = c * cell; x < Math.min(width, (c + 1) * cell); x += step) spots.push((y * width + x) * 4);
      }
      const light = (i: number) => data[i]! + data[i + 1]! * 2 + data[i + 2]!;
      spots.sort((p, q) => light(p) - light(q));
      const top = spots.slice(Math.floor(spots.length * 0.7));
      for (let k = 0; k < 3; k++) grid[k]![r * cols + c] = top.reduce((sum, i) => sum + data[i + k]!, 0) / top.length;
    }
  }
  const around = (from: Float32Array, reach: number, join: (list: number[]) => number) => from.map((_, i) => {
    const r = Math.floor(i / cols), c = i % cols, list: number[] = [];
    for (let y = Math.max(0, r - reach); y <= Math.min(rows - 1, r + reach); y++) for (let x = Math.max(0, c - reach); x <= Math.min(cols - 1, c + reach); x++) list.push(from[y * cols + x]!);
    return join(list);
  });
  const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const overall = grid.map((plane) => overallLight(plane, cols, rows));
  // A shadow darkens every colour alike. A picture does not, and must not be lit up as if it were shaded paper.
  const picture = grid[0]!.map((_, i) => {
    const share = [0, 1, 2].map((k) => grid[k]![i]! / overall[k]![i]!);
    return Math.max(...share) - Math.min(...share) > 0.07 ? 1 : 0;
  });
  return {
    cell, cols, rows,
    grid: grid.map((plane, k) => {
      // Print is darker than paper, so take the brightest nearby, then smooth it.
      const bright = around(plane, 2, (list) => Math.max(...list));
      const lit = bright.map((value, i) => Math.max(value, overall[k]![i]! * (keepPictures && picture[i] ? 1 : 0.5)));
      return around(lit, keepPictures ? 1 : 2, mean);
    }),
  };
}

/** `clean` turns uneven light into white paper and leaves coloured pictures alone, `print` leaves only black and white, `photo` changes nothing. */
export function applyLook(page: Picture, look: Look): void {
  if (look === 'photo') return;
  const { data, width, height } = page;
  const { cell, cols, rows, grid } = paperLight(page, look === 'clean');
  for (let y = 0; y < height; y++) {
    const gy = Math.min(rows - 1, Math.max(0, (y + 0.5) / cell - 0.5)), r0 = Math.floor(gy), r1 = Math.min(rows - 1, r0 + 1), fy = gy - r0;
    for (let x = 0; x < width; x++) {
      const gx = Math.min(cols - 1, Math.max(0, (x + 0.5) / cell - 0.5)), c0 = Math.floor(gx), c1 = Math.min(cols - 1, c0 + 1), fx = gx - c0;
      const i = (y * width + x) * 4;
      let grey = 0;
      for (let k = 0; k < 3; k++) {
        const g = grid[k]!;
        const paper = (g[r0 * cols + c0]! * (1 - fx) + g[r0 * cols + c1]! * fx) * (1 - fy) + (g[r1 * cols + c0]! * (1 - fx) + g[r1 * cols + c1]! * fx) * fy;
        const share = data[i + k]! / Math.max(1, paper);
        if (look === 'clean') data[i + k] = ((share - 0.08) / 0.84) * 255;
        else grey += share * [0.299, 0.587, 0.114][k]!;
      }
      if (look === 'print') data[i] = data[i + 1] = data[i + 2] = ((grey - 0.62) / 0.2) * 255;
    }
  }
}

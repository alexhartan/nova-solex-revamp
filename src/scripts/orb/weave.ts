const COLUMNS = 8;
const ROWS = 512;
const VARIETY = 0.6;

export const createWeave = () => {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pixels = new Uint8Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    const base = random();
    for (let column = 0; column < COLUMNS; column++) pixels[row * COLUMNS + column] = 255 * (base + (random() - base) * VARIETY);
  }
  return { width: COLUMNS, height: ROWS, pixels };
};

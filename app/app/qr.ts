// QR code for one BNB address (42 characters): version 3, error level M, mask 0.
// Drawn here so the address never goes to an image service.
const N = 29;
const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

export function qrPath(address: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return "";
  const bits: number[] = [];
  const push = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  push(4, 4); push(42, 8); for (const c of address) push(c.charCodeAt(0), 8); push(0, 4);
  const data = Array.from({ length: 44 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));
  // Reed-Solomon, 26 check bytes
  let gen = [1];
  for (let i = 0; i < 26; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const rem = [...data, ...new Array(26).fill(0)];
  for (let i = 0; i < 44; i++) { const f = rem[i]; if (f) gen.forEach((g, j) => { rem[i + j] ^= mul(g, f); }); }
  const all = [...data, ...rem.slice(44)];

  const m: (number | null)[][] = Array.from({ length: N }, () => new Array(N).fill(null));
  const finder = (r: number, c: number) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) if (m[r + y]?.[c + x] !== undefined) { const d = Math.max(Math.abs(y - 3), Math.abs(x - 3)); m[r + y][c + x] = d === 2 || d > 3 ? 0 : 1; } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) m[22 + y][22 + x] = Math.max(Math.abs(y), Math.abs(x)) === 1 ? 0 : 1;
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = i % 2 ? 0 : 1;
  const fmt = 0b101010000010010; // level M, mask 0
  for (let i = 0; i < 15; i++) {
    const b = (fmt >> i) & 1;
    if (i < 6) m[i][8] = b; else if (i < 8) m[i + 1][8] = b; else m[N - 15 + i][8] = b;
    if (i < 8) m[8][N - 1 - i] = b; else if (i < 9) m[8][7] = b; else m[8][14 - i] = b;
  }
  m[N - 8][8] = 1;
  let k = 0;
  for (let c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let i = 0; i < N; i++) {
      const up = ((c + 1) & 2) === 0, r = up ? N - 1 - i : i;
      for (const x of [c, c - 1]) if (m[r][x] === null) { const b = k < 560 ? (all[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; m[r][x] = b ^ ((r + x) % 2 === 0 ? 1 : 0); }
    }
  }
  return m.flatMap((row, y) => row.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ""))).join("");
}
export const QR_SIZE = N;

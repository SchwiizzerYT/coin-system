const PALETTES = [
  ["#2563EB", "#93C5FD", "#EFF6FF"],
  ["#0D9488", "#5EEAD4", "#F0FDFA"],
  ["#7C3AED", "#C4B5FD", "#F5F3FF"],
  ["#D97706", "#FCD34D", "#FFFBEB"],
  ["#DC2626", "#FCA5A5", "#FEF2F2"],
  ["#0284C7", "#7DD3FC", "#F0F9FF"],
  ["#C026D3", "#F0ABFC", "#FDF4FF"],
  ["#059669", "#6EE7B7", "#ECFDF5"],
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface IdenticonData {
  fg: string;
  accent: string;
  bg: string;
  cells: Array<{ x: number; y: number; color: string }>;
}

export function generateIdenticon(seed: string): IdenticonData {
  const hash = hashString(seed || "educoin");
  const palette = PALETTES[hash % PALETTES.length];
  const [fg, accent, bg] = palette;

  const cells: Array<{ x: number; y: number; color: string }> = [];
  // 5x5 simmetrik identicon panjarasi
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bitIndex = (y * 3 + x) % 30;
      const on = ((hash >> bitIndex) & 1) === 1;
      if (on) {
        const useAccent = ((hash >> ((bitIndex + 7) % 30)) & 1) === 1;
        const color = useAccent ? accent : fg;
        cells.push({ x, y, color });
        if (x < 2) {
          cells.push({ x: 4 - x, y, color });
        }
      }
    }
  }

  // Bo'sh bo'lib qolmasligi uchun markazni doim yoqish
  if (cells.length === 0) {
    cells.push({ x: 2, y: 2, color: fg });
    cells.push({ x: 1, y: 2, color: accent });
    cells.push({ x: 3, y: 2, color: accent });
  }

  return { fg, accent, bg, cells };
}

export type CategoryType = "button" | "input";

export interface ScoreCategory {
  key: string;
  label: string;
  type: CategoryType;
  min: number;
  max: number;
  color: string;
  /** Rang nomi (ma'lumot uchun) */
  colorName: string;
  /** UI da tugma/badge foni va matn ranglari */
  softBg: string;
  activeText: string;
  border: string;
  iconBg: string;
}

export const SCORE_CATEGORIES: ScoreCategory[] = [
  {
    key: "hulq",
    label: "Hulq",
    type: "button",
    min: 0,
    max: 10,
    color: "#2563EB",
    colorName: "ko'k",
    softBg: "#EFF6FF",
    activeText: "#FFFFFF",
    border: "#BFDBFE",
    iconBg: "#DBEAFE",
  },
  {
    key: "imtihon",
    label: "Imtihon",
    type: "input",
    min: 0,
    max: 500,
    color: "#3B82F6",
    colorName: "ko'k",
    softBg: "#EFF6FF",
    activeText: "#1D4ED8",
    border: "#93C5FD",
    iconBg: "#DBEAFE",
  },
  {
    key: "vazifa",
    label: "Vazifa",
    type: "input",
    min: 0,
    max: 100,
    color: "#0D9488",
    colorName: "moviy-yashil",
    softBg: "#F0FDFA",
    activeText: "#0F766E",
    border: "#5EEAD4",
    iconBg: "#CCFBF1",
  },
  {
    key: "qatnashdi",
    label: "Qatnashdi",
    type: "button",
    min: 0,
    max: 25,
    color: "#DC2626",
    colorName: "qizil",
    softBg: "#FEF2F2",
    activeText: "#FFFFFF",
    border: "#FECACA",
    iconBg: "#FEE2E2",
  },
  {
    key: "vaqtida",
    label: "Vaqtida",
    type: "button",
    min: 0,
    max: 25,
    color: "#92400E",
    colorName: "jigarrang",
    softBg: "#FFFBEB",
    activeText: "#FFFFFF",
    border: "#FDE68A",
    iconBg: "#FEF3C7",
  },
  {
    key: "faollik",
    label: "Faollik",
    type: "button",
    min: 0,
    max: 30,
    color: "#1E3A8A",
    colorName: "to'q moviy",
    softBg: "#EFF6FF",
    activeText: "#FFFFFF",
    border: "#93C5FD",
    iconBg: "#DBEAFE",
  },
  {
    key: "organish",
    label: "O'rganish",
    type: "button",
    min: 0,
    max: 100,
    color: "#2563EB",
    colorName: "ko'k",
    softBg: "#EFF6FF",
    activeText: "#FFFFFF",
    border: "#BFDBFE",
    iconBg: "#DBEAFE",
  },
  {
    key: "kitob_oqish",
    label: "Kitob o'qish",
    type: "button",
    min: 0,
    max: 100,
    color: "#C026D3",
    colorName: "pushti-binafsha",
    softBg: "#FDF4FF",
    activeText: "#FFFFFF",
    border: "#F5D0FE",
    iconBg: "#FAE8FF",
  },
  {
    key: "podcast_korish",
    label: "Podcast ko'rish",
    type: "button",
    min: 0,
    max: 50,
    color: "#1D4ED8",
    colorName: "ko'k",
    softBg: "#EFF6FF",
    activeText: "#FFFFFF",
    border: "#BFDBFE",
    iconBg: "#DBEAFE",
  },
];

export const CATEGORY_MAP: Record<string, ScoreCategory> = Object.fromEntries(
  SCORE_CATEGORIES.map((c) => [c.key, c]),
);

export const CATEGORY_KEYS = SCORE_CATEGORIES.map((c) => c.key);

export function getCategoryByKey(key: string): ScoreCategory | undefined {
  return CATEGORY_MAP[key];
}

export function isValidCategoryValue(key: string, value: number): boolean {
  const category = CATEGORY_MAP[key];
  if (!category) return false;
  if (!Number.isInteger(value)) return false;
  if (category.type === "button") {
    return value === 0 || value === category.max;
  }
  return value >= category.min && value <= category.max;
}

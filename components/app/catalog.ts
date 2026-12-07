export const categories = [
  ["all", "All tools"],
  ["power-tools", "Power tools"],
  ["garden", "Garden"],
  ["kitchen", "Kitchen"],
  ["camping", "Camping"],
  ["diy", "DIY"],
  ["other", "Other"],
] as const;

export const conditions = [
  ["new", "New"],
  ["excellent", "Excellent"],
  ["good", "Good"],
  ["well-used", "Well used"],
] as const;

export const categoryImages: Record<string, string> = {
  "power-tools": "/images/category-power.webp",
  garden: "/images/category-garden.webp",
  kitchen: "/images/category-kitchen.webp",
  camping: "/images/category-camping.webp",
  diy: "/images/category-diy.webp",
  other: "/images/category-other.webp",
};

export const fallbackImage = "/images/bench-work.webp";

export type Category = (typeof categories)[number][0];
export type ToolCategory = Exclude<Category, "all">;
export type Condition = (typeof conditions)[number][0];

export const categoryName = (value: string) =>
  categories.find(([key]) => key === value)?.[1] ?? value;
export const conditionName = (value: string) =>
  conditions.find(([key]) => key === value)?.[1] ?? value;
export const isCategory = (value: string | null): value is Category =>
  categories.some(([key]) => key === value);

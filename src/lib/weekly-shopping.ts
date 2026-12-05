import type { IngredientDTO, RecipeIngredientDTO } from "@/lib/planner";

export interface WeeklyShoppingBlock {
  id?: number;
  label?: string;
  servingsCount: number;
  recipe: {
    title: string;
    baseServings: number;
    ingredients: RecipeIngredientDTO[];
  };
}

export interface WeeklyShoppingLine {
  ingredientId: number;
  slug: string;
  name: string;
  category: string;
  unit: string;
  quantityNeeded: number;
  packSize: number;
  packLabel: string;
  packsToBuy: number;
  priceIdr: number;
  estimatedTotalIdr: number;
  isStaple: boolean;
  isRice: boolean;
  checked: boolean;
  usedInRecipes: string[];
}

export interface WeeklyShoppingSection {
  key: string;
  lines: WeeklyShoppingLine[];
  totalIdr: number;
}

export interface WeeklyShoppingResult {
  sections: WeeklyShoppingSection[];
  haveLines: WeeklyShoppingLine[];
  totalPackCostIdr: number;
  totalProportionalCostIdr: number;
  essentialTotalIdr: number;
  recipeTotalIdr: number;
}

export interface BuildWeeklyShoppingInput {
  blocks: WeeklyShoppingBlock[];
  checkedMap?: Map<number, boolean>;
  riceIngredient?: IngredientDTO;
  totalWeeklyPortions?: number;
  staples?: IngredientDTO[];
  pantryHave?: Set<number>;
}

const CATEGORY_GROUP: Record<string, string> = {
  Protein: "protein",
  "Sayur & Pelengkap": "sayur",
  Sayur: "sayur",
  "Bumbu & Rempah": "bumbu",
  Bumbu: "bumbu",
  Sembako: "sembako",
  "Bahan Pokok": "sembako",
};

const SECTION_ORDER = ["essential", "protein", "sayur", "bumbu", "sembako"];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function makeLine(
  ingredient: IngredientDTO,
  quantityNeeded: number,
  usedInRecipes: Set<string>,
  checked: boolean,
  isRice: boolean
): WeeklyShoppingLine {
  const packsToBuy =
    ingredient.packSize > 0 ? Math.ceil(quantityNeeded / ingredient.packSize) : 1;
  return {
    ingredientId: ingredient.id,
    slug: ingredient.slug,
    name: ingredient.name,
    category: ingredient.category,
    unit: ingredient.unit,
    quantityNeeded: round1(quantityNeeded),
    packSize: ingredient.packSize,
    packLabel: ingredient.packLabel,
    packsToBuy,
    priceIdr: ingredient.priceIdr,
    estimatedTotalIdr: packsToBuy * ingredient.priceIdr,
    isStaple: Boolean(ingredient.isStaple),
    isRice,
    checked,
    usedInRecipes: Array.from(usedInRecipes),
  };
}

export function buildWeeklyShopping({
  blocks,
  checkedMap = new Map(),
  riceIngredient,
  totalWeeklyPortions = 0,
  staples = [],
  pantryHave = new Set(),
}: BuildWeeklyShoppingInput): WeeklyShoppingResult {
  const quantities = new Map<
    number,
    {
      ingredient: IngredientDTO;
      qty: number;
      usedInRecipes: Set<string>;
      isRice: boolean;
    }
  >();

  for (const block of blocks) {
    const ratio =
      block.recipe.baseServings > 0
        ? block.servingsCount / block.recipe.baseServings
        : 1;
    for (const ri of block.recipe.ingredients) {
      const qty = ri.quantity * ratio;
      const existing = quantities.get(ri.ingredient.id);
      if (existing) {
        existing.qty += qty;
        existing.usedInRecipes.add(block.recipe.title);
      } else {
        quantities.set(ri.ingredient.id, {
          ingredient: ri.ingredient,
          qty,
          usedInRecipes: new Set([block.recipe.title]),
          isRice: false,
        });
      }
    }
  }

  if (riceIngredient && totalWeeklyPortions > 0) {
    const existing = quantities.get(riceIngredient.id);
    if (existing) {
      existing.qty = Math.max(existing.qty, totalWeeklyPortions * 125);
      existing.isRice = true;
    } else {
      quantities.set(riceIngredient.id, {
        ingredient: riceIngredient,
        qty: totalWeeklyPortions * 125,
        usedInRecipes: new Set(),
        isRice: true,
      });
    }
  }

  // Essential kitchen staples are bought once per week: at least one pack,
  // more only when the week's recipes need more than that.
  for (const staple of staples) {
    if (staple.packSize <= 0) continue;
    const existing = quantities.get(staple.id);
    if (existing) {
      existing.qty = Math.max(existing.qty, staple.packSize);
      continue;
    }
    quantities.set(staple.id, {
      ingredient: staple,
      qty: staple.packSize,
      usedInRecipes: new Set(),
      isRice: false,
    });
  }

  const sections = new Map<string, WeeklyShoppingLine[]>();
  const haveLines: WeeklyShoppingLine[] = [];
  let totalPackCostIdr = 0;
  let totalProportionalCostIdr = 0;
  let essentialTotalIdr = 0;
  let recipeTotalIdr = 0;

  for (const entry of quantities.values()) {
    const { ingredient, qty, usedInRecipes, isRice } = entry;
    const checked = checkedMap.get(ingredient.id) ?? false;

    if (pantryHave.has(ingredient.id)) {
      if (qty <= 0) continue;
      haveLines.push(
        makeLine(ingredient, qty, usedInRecipes, checked, isRice)
      );
      continue;
    }

    if (qty <= 0) continue;
    const line = makeLine(ingredient, qty, usedInRecipes, checked, isRice);
    const group =
      ingredient.isStaple || isRice
        ? "essential"
        : CATEGORY_GROUP[ingredient.category] ?? "sembako";
    const list = sections.get(group) ?? [];
    list.push(line);
    sections.set(group, list);

    totalPackCostIdr += line.estimatedTotalIdr;
    totalProportionalCostIdr +=
      ingredient.packSize > 0
        ? Math.round((qty / ingredient.packSize) * ingredient.priceIdr)
        : ingredient.priceIdr;
    if (line.isStaple || line.isRice) {
      essentialTotalIdr += line.estimatedTotalIdr;
    } else {
      recipeTotalIdr += line.estimatedTotalIdr;
    }
  }

  const ordered: WeeklyShoppingSection[] = [];
  for (const key of SECTION_ORDER) {
    const lines = sections.get(key);
    if (!lines || lines.length === 0) continue;
    lines.sort((a, b) => a.name.localeCompare(b.name, "id"));
    ordered.push({
      key,
      lines,
      totalIdr: lines.reduce((sum, line) => sum + line.estimatedTotalIdr, 0),
    });
  }

  haveLines.sort((a, b) => a.name.localeCompare(b.name, "id"));

  return {
    sections: ordered,
    haveLines,
    totalPackCostIdr,
    totalProportionalCostIdr,
    essentialTotalIdr,
    recipeTotalIdr,
  };
}

export function collectShoppingCandidates(
  blocks: WeeklyShoppingBlock[],
  riceIngredient: IngredientDTO | undefined,
  totalWeeklyPortions: number,
  staples: IngredientDTO[]
): WeeklyShoppingLine[] {
  return buildWeeklyShopping({
    blocks,
    riceIngredient,
    totalWeeklyPortions,
    staples,
  }).sections.flatMap((section) => section.lines);
}

import { ALLERGEN_OPTIONS } from "@/lib/preferences";

export interface IngredientDTO {
  id: number;
  slug: string;
  name: string;
  category: string;
  unit: string;
  packSize: number;
  packLabel: string;
  priceIdr: number;
  priceSourceName: string;
  priceSourceUrl: string | null;
  isVerifiedPrice: boolean;
  isShrimpMeat: boolean;
  isShrimpDerivative: boolean;
  notes: string | null;
  updatedAt: string;
}

export interface RecipeIngredientDTO {
  id: number;
  quantity: number;
  unitNote: string;
  isOptional: boolean;
  ingredient: IngredientDTO;
}

export interface RecipeDTO {
  id: number;
  slug: string;
  title: string;
  description: string;
  sourceInspiration: string;
  cuisine: string;
  isPublished: boolean;
  proteinType: string;
  mealType: string;
  baseServings: number;
  prepMinutes: number;
  cookMinutes: number;
  noFridgeSafe: boolean;
  shelfLifeHoursAc: number;
  storageMethod: string;
  reheatGuide: string;
  freshSideSuggestion: string;
  steps: string[];
  hasShrimpMeat: boolean;
  hasShrimpDerivative: boolean;
  isNonHalal: boolean;
  eatingStyles: string[];
  dietTags: string[];
  requiredTools: string[];
  allergenTags: string[];
  ingredients: RecipeIngredientDTO[];
  estimatedCostPerBatchIdr: number;
  estimatedCostPerServingIdr: number;
}

export interface PlannerSettingDTO {
  id: number;
  userId: number;
  onboardingDone: boolean;
  peopleCount: number;
  mealsPerDay: number;
  batchDays: number;
  weeklyBudgetIdr: number;
  budgetPeriodDays: number;
  includeRiceInBudget: boolean;
  eatingPreference: string;
  dietType: string;
  countryScope: string;
  kitchenTools: string[];
  likedIngredients: string[];
  dislikedIngredients: string[];
  avoidAllergens: string[];
  halalPreference: string;
  noFridgeMode: boolean;
  mainMealsOnly: boolean;
  locationLabel: string;
  preferredStore: string;
}

export interface ShoppingItemDTO {
  ingredientId: number;
  slug: string;
  name: string;
  category: string;
  unit: string;
  totalQuantityNeeded: number;
  packSize: number;
  packLabel: string;
  packsToBuy: number;
  unitPriceIdr: number;
  estimatedTotalIdr: number;
  proportionCostIdr: number;
  priceSourceName: string;
  priceSourceUrl: string | null;
  isVerifiedPrice: boolean;
  isShrimpDerivative: boolean;
  usedInRecipes: string[];
  checked: boolean;
}

export function dailyBudgetIdr(
  setting: Pick<PlannerSettingDTO, "weeklyBudgetIdr" | "budgetPeriodDays">
): number {
  const days = setting.budgetPeriodDays > 0 ? setting.budgetPeriodDays : 7;
  return Math.round(setting.weeklyBudgetIdr / days);
}

export function weeklyBudgetEquivalentIdr(
  setting: Pick<PlannerSettingDTO, "weeklyBudgetIdr" | "budgetPeriodDays">
): number {
  const days = setting.budgetPeriodDays > 0 ? setting.budgetPeriodDays : 7;
  return Math.round((setting.weeklyBudgetIdr * 7) / days);
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function safeJsonArray(raw: string | null | undefined, fallback: string[] = []): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

function containsTerm(haystack: string, term: string): boolean {
  let from = 0;
  while (from <= haystack.length) {
    const idx = haystack.indexOf(term, from);
    if (idx === -1) return false;
    const before = idx === 0 ? " " : haystack[idx - 1];
    const after =
      idx + term.length >= haystack.length ? " " : haystack[idx + term.length];
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
    from = idx + 1;
  }
  return false;
}

const ALLERGEN_EN: Record<string, string> = {
  susu: "milk",
  telur: "egg",
  seafood: "seafood & shellfish",
  ikan: "fish",
  "kacang-tanah": "peanut",
  "kacang-pohon": "tree nuts",
  gluten: "gluten & wheat",
  kedelai: "soy",
  wijen: "sesame",
};

const TOOL_EN: Record<string, string> = {
  "Kompor & Wajan": "stove & pan",
  "Rice Cooker": "rice cooker",
  "Blender / Chopper": "blender",
  Kukusan: "steamer",
  "Air Fryer": "air fryer",
  Oven: "oven",
  Microwave: "microwave",
};

export function isRecipeBlockedReason(
  recipe: Pick<
    RecipeDTO,
    | "title"
    | "description"
    | "mealType"
    | "isNonHalal"
    | "noFridgeSafe"
    | "eatingStyles"
    | "requiredTools"
    | "allergenTags"
    | "ingredients"
  >,
  settings: PlannerSettingDTO | null,
  lang: "id" | "en" = "id"
): string | null {
  if (!settings) return null;
  const en = lang === "en";

  if (settings.mainMealsOnly && recipe.mealType !== "MAIN") {
    return en
      ? "Snack or side dish, not a main meal"
      : "Camilan/sayur, bukan makan besar";
  }

  if (settings.halalPreference === "Halal" && recipe.isNonHalal) {
    return en ? "Contains non-halal ingredients" : "Mengandung bahan non-halal";
  }
  if (settings.halalPreference === "Non-halal" && !recipe.isNonHalal) {
    return en ? "Not a non-halal menu" : "Bukan menu non-halal";
  }

  const avoid = settings.avoidAllergens ?? [];
  if (avoid.length > 0) {
    const haystack = [
      recipe.title,
      ...recipe.ingredients.map((i) => i.ingredient.name),
    ]
      .join(" ")
      .toLowerCase();
    const tags = recipe.allergenTags.map((t) => t.toLowerCase());
    for (const value of avoid) {
      const option = ALLERGEN_OPTIONS.find((o) => o.value === value);
      if (!option) continue;
      const tagHit = option.tagKeys.some((key) =>
        tags.some((tag) => tag === key || tag.includes(key))
      );
      const termHit = option.terms.some((term) =>
        containsTerm(haystack, term.toLowerCase())
      );
      if (tagHit || termHit) {
        return en
          ? `Contains ${ALLERGEN_EN[option.value] ?? option.label} (allergy)`
          : `Mengandung ${option.label} (alergi)`;
      }
    }
  }

  if (settings.noFridgeMode && !recipe.noFridgeSafe) {
    return en
      ? "Needs a fridge to keep 2 days"
      : "Butuh kulkas untuk simpan 2 hari";
  }

  if (
    settings.eatingPreference &&
    !recipe.eatingStyles.includes(settings.eatingPreference)
  ) {
    return en
      ? `Doesn't fit ${settings.eatingPreference} eating style`
      : `Tidak sesuai pola makan ${settings.eatingPreference}`;
  }

  const dislikedLower = settings.dislikedIngredients.map((d) =>
    d.trim().toLowerCase()
  );
  if (dislikedLower.length > 0) {
    const haystack = [
      recipe.title,
      recipe.description,
      ...recipe.allergenTags,
      ...recipe.ingredients.map((i) => i.ingredient.name),
    ]
      .join(" ")
      .toLowerCase();

    for (const term of dislikedLower) {
      if (!term) continue;
      if (containsTerm(haystack, term)) {
        return en ? `Contains ${term}` : `Mengandung ${term}`;
      }
      if (recipe.allergenTags.some((t) => t.toLowerCase() === term)) {
        return en ? `Contains ${term}` : `Mengandung ${term}`;
      }
    }
  }

  if (settings.kitchenTools.length > 0) {
    const hasCompatibleTool = recipe.requiredTools.some((t) =>
      settings.kitchenTools.includes(t)
    );
    if (!hasCompatibleTool) {
      const tools = recipe.requiredTools
        .map((t) => (en ? TOOL_EN[t] ?? t : t))
        .join(" / ");
      return en ? `Needs ${tools}` : `Butuh ${tools}`;
    }
  }

  return null;
}

export function calculateRecipeCost(
  ingredients: RecipeIngredientDTO[],
  baseServings: number,
  targetServings: number
): { proportionalCost: number; perServingCost: number } {
  const ratio = baseServings > 0 ? targetServings / baseServings : 1;
  let proportionalCost = 0;

  for (const item of ingredients) {
    const needed = item.quantity * ratio;
    const packCost =
      item.ingredient.packSize > 0
        ? (needed / item.ingredient.packSize) * item.ingredient.priceIdr
        : 0;
    proportionalCost += packCost;
  }

  return {
    proportionalCost: Math.round(proportionalCost),
    perServingCost:
      targetServings > 0 ? Math.round(proportionalCost / targetServings) : 0,
  };
}

export function buildShoppingList(
  blocks: Array<{
    servingsCount: number;
    recipe: {
      title: string;
      baseServings: number;
      ingredients: RecipeIngredientDTO[];
    };
  }>,
  checkedMap: Map<number, boolean>,
  riceIngredient?: IngredientDTO,
  totalWeeklyPortions = 28
): {
  items: ShoppingItemDTO[];
  totalPackCostIdr: number;
  totalProportionalCostIdr: number;
} {
  const map = new Map<
    number,
    {
      ingredient: IngredientDTO;
      totalQuantityNeeded: number;
      usedInRecipes: Set<string>;
    }
  >();

  for (const block of blocks) {
    const ratio =
      block.recipe.baseServings > 0
        ? block.servingsCount / block.recipe.baseServings
        : 1;

    for (const ri of block.recipe.ingredients) {
      const qty = ri.quantity * ratio;
      const existing = map.get(ri.ingredient.id);
      if (existing) {
        existing.totalQuantityNeeded += qty;
        existing.usedInRecipes.add(block.recipe.title);
      } else {
        map.set(ri.ingredient.id, {
          ingredient: ri.ingredient,
          totalQuantityNeeded: qty,
          usedInRecipes: new Set([block.recipe.title]),
        });
      }
    }
  }

  if (riceIngredient && totalWeeklyPortions > 0) {
    const riceGrams = totalWeeklyPortions * 125;
    map.set(riceIngredient.id, {
      ingredient: riceIngredient,
      totalQuantityNeeded: riceGrams,
      usedInRecipes: new Set([`Nasi putih (${totalWeeklyPortions} porsi)`]),
    });
  }

  const items: ShoppingItemDTO[] = [];
  let totalPackCostIdr = 0;
  let totalProportionalCostIdr = 0;

  for (const entry of map.values()) {
    const { ingredient, totalQuantityNeeded, usedInRecipes } = entry;
    const packsToBuy =
      ingredient.packSize > 0
        ? Math.ceil(totalQuantityNeeded / ingredient.packSize)
        : 1;
    const estimatedTotalIdr = packsToBuy * ingredient.priceIdr;
    const proportionCostIdr =
      ingredient.packSize > 0
        ? Math.round((totalQuantityNeeded / ingredient.packSize) * ingredient.priceIdr)
        : ingredient.priceIdr;

    totalPackCostIdr += estimatedTotalIdr;
    totalProportionalCostIdr += proportionCostIdr;

    items.push({
      ingredientId: ingredient.id,
      slug: ingredient.slug,
      name: ingredient.name,
      category: ingredient.category,
      unit: ingredient.unit,
      totalQuantityNeeded: Math.round(totalQuantityNeeded * 10) / 10,
      packSize: ingredient.packSize,
      packLabel: ingredient.packLabel,
      packsToBuy,
      unitPriceIdr: ingredient.priceIdr,
      estimatedTotalIdr,
      proportionCostIdr,
      priceSourceName: ingredient.priceSourceName,
      priceSourceUrl: ingredient.priceSourceUrl,
      isVerifiedPrice: ingredient.isVerifiedPrice,
      isShrimpDerivative: ingredient.isShrimpDerivative,
      usedInRecipes: Array.from(usedInRecipes),
      checked: checkedMap.get(ingredient.id) ?? false,
    });
  }

  const categoryOrder: Record<string, number> = {
    Protein: 1,
    "Sayur & Pelengkap": 2,
    "Bumbu & Rempah": 3,
    Sembako: 4,
  };

  items.sort((a, b) => {
    const catDiff =
      (categoryOrder[a.category] ?? 9) - (categoryOrder[b.category] ?? 9);
    if (catDiff !== 0) return catDiff;
    return a.name.localeCompare(b.name, "id");
  });

  return {
    items,
    totalPackCostIdr,
    totalProportionalCostIdr,
  };
}

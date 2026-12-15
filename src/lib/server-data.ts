import { prisma } from "@/lib/prisma";
import {
  calculateRecipeCost,
  IngredientDTO,
  isRecipeBlockedReason,
  PlannerSettingDTO,
  RecipeDTO,
  safeJsonArray,
  weeklyBudgetEquivalentIdr,
} from "@/lib/planner";
import { buildWeeklyShopping } from "@/lib/weekly-shopping";

const CATALOG_TTL_MS = 30_000;

async function fetchRecipeCatalogRows() {
  return prisma.recipe.findMany({
    include: { ingredients: { include: { ingredient: true } } },
    orderBy: { id: "asc" },
  });
}

async function fetchIngredientCatalogRows() {
  return prisma.ingredient.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

type RecipeCatalogRows = Awaited<ReturnType<typeof fetchRecipeCatalogRows>>;
type IngredientCatalogRows = Awaited<
  ReturnType<typeof fetchIngredientCatalogRows>
>;

interface CatalogCache {
  recipes: { at: number; rows: RecipeCatalogRows } | null;
  ingredients: { at: number; rows: IngredientCatalogRows } | null;
}

const catalogHolder = globalThis as typeof globalThis & {
  __wcCatalogCache?: CatalogCache;
};

function catalogCache(): CatalogCache {
  if (!catalogHolder.__wcCatalogCache) {
    catalogHolder.__wcCatalogCache = { recipes: null, ingredients: null };
  }
  return catalogHolder.__wcCatalogCache;
}

export function invalidateCatalogCache(
  kind: "recipes" | "ingredients" | "all" = "all"
) {
  const cache = catalogCache();
  if (kind !== "ingredients") cache.recipes = null;
  if (kind !== "recipes") cache.ingredients = null;
}

async function loadRecipeCatalog(): Promise<RecipeCatalogRows> {
  const cache = catalogCache();
  if (cache.recipes && Date.now() - cache.recipes.at < CATALOG_TTL_MS) {
    return cache.recipes.rows;
  }
  const rows = await fetchRecipeCatalogRows();
  cache.recipes = { at: Date.now(), rows };
  return rows;
}

async function loadIngredientCatalog(): Promise<IngredientCatalogRows> {
  const cache = catalogCache();
  if (
    cache.ingredients &&
    Date.now() - cache.ingredients.at < CATALOG_TTL_MS
  ) {
    return cache.ingredients.rows;
  }
  const rows = await fetchIngredientCatalogRows();
  cache.ingredients = { at: Date.now(), rows };
  return rows;
}

function mapIngredient(ing: {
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
  isStaple: boolean;
  notes: string | null;
  updatedAt: Date;
}): IngredientDTO {
  return {
    ...ing,
    updatedAt: ing.updatedAt.toISOString(),
  };
}

export function buildBlocksSchedule(batchDays: number, peopleCount: number, mealsPerDay: number) {
  const perDay = peopleCount * mealsPerDay;
  if (batchDays === 1) {
    return [
      { blockOrder: 1, label: "Senin", daysCount: 1, servingsCount: perDay },
      { blockOrder: 2, label: "Selasa", daysCount: 1, servingsCount: perDay },
      { blockOrder: 3, label: "Rabu", daysCount: 1, servingsCount: perDay },
      { blockOrder: 4, label: "Kamis", daysCount: 1, servingsCount: perDay },
      { blockOrder: 5, label: "Jumat", daysCount: 1, servingsCount: perDay },
      { blockOrder: 6, label: "Sabtu", daysCount: 1, servingsCount: perDay },
      { blockOrder: 7, label: "Minggu", daysCount: 1, servingsCount: perDay },
    ];
  }
  if (batchDays === 3) {
    return [
      { blockOrder: 1, label: "Senin – Rabu", daysCount: 3, servingsCount: 3 * perDay },
      { blockOrder: 2, label: "Kamis – Sabtu", daysCount: 3, servingsCount: 3 * perDay },
      { blockOrder: 3, label: "Minggu", daysCount: 1, servingsCount: perDay },
    ];
  }
  return [
    { blockOrder: 1, label: "Senin – Selasa", daysCount: 2, servingsCount: 2 * perDay },
    { blockOrder: 2, label: "Rabu – Kamis", daysCount: 2, servingsCount: 2 * perDay },
    { blockOrder: 3, label: "Jumat – Sabtu", daysCount: 2, servingsCount: 2 * perDay },
    { blockOrder: 4, label: "Minggu", daysCount: 1, servingsCount: perDay },
  ];
}

function estimateMinimumPlanCostIdr(
  slots: number[],
  recipes: RecipeDTO[],
  riceIngredient: IngredientDTO | undefined,
  staples: IngredientDTO[]
): number {
  if (slots.length === 0 || recipes.length === 0) return 0;
  const meta = new Map<number, { packSize: number; price: number }>();
  for (const recipe of recipes) {
    for (const ri of recipe.ingredients) {
      if (!meta.has(ri.ingredient.id)) {
        meta.set(ri.ingredient.id, {
          packSize: ri.ingredient.packSize,
          price: ri.ingredient.priceIdr,
        });
      }
    }
  }
  const quantities = new Map<number, number>();
  const totalServings = slots.reduce((sum, n) => sum + n, 0);
  if (riceIngredient && riceIngredient.packSize > 0) {
    quantities.set(riceIngredient.id, totalServings * 125);
    meta.set(riceIngredient.id, {
      packSize: riceIngredient.packSize,
      price: riceIngredient.priceIdr,
    });
  }
  const costOf = (id: number, qty: number) => {
    const m = meta.get(id);
    if (!m || m.packSize <= 0 || qty <= 0) return 0;
    return Math.ceil(qty / m.packSize) * m.price;
  };

  const used = new Set<number>();
  for (const servings of slots) {
    let best: RecipeDTO | null = null;
    let bestAdds: Map<number, number> | null = null;
    let bestDelta = Infinity;
    const pool =
      used.size < recipes.length
        ? recipes.filter((r) => !used.has(r.id))
        : recipes;
    for (const recipe of pool) {
      const ratio = servings / Math.max(1, recipe.baseServings);
      const adds = new Map<number, number>();
      for (const ri of recipe.ingredients) {
        adds.set(
          ri.ingredient.id,
          (adds.get(ri.ingredient.id) ?? 0) + ri.quantity * ratio
        );
      }
      let delta = 0;
      for (const [id, add] of adds) {
        if (!meta.has(id)) continue;
        const current = quantities.get(id) ?? 0;
        delta += costOf(id, current + add) - costOf(id, current);
      }
      if (delta < bestDelta) {
        bestDelta = delta;
        best = recipe;
        bestAdds = adds;
      }
    }
    if (!best || !bestAdds) break;
    used.add(best.id);
    for (const [id, add] of bestAdds) {
      quantities.set(id, (quantities.get(id) ?? 0) + add);
    }
  }

  for (const staple of staples) {
    if (staple.packSize <= 0) continue;
    const current = quantities.get(staple.id) ?? 0;
    quantities.set(staple.id, Math.max(current, staple.packSize));
    meta.set(staple.id, {
      packSize: staple.packSize,
      price: staple.priceIdr,
    });
  }

  let total = 0;
  for (const [id, qty] of quantities) total += costOf(id, qty);
  return total;
}

function pickEligibleRecipes(
  mappedRecipes: RecipeDTO[],
  setting: PlannerSettingDTO
): RecipeDTO[] {
  const mainPool = setting.mainMealsOnly
    ? mappedRecipes.filter((r) => r.mealType === "MAIN")
    : mappedRecipes;
  const pool = mainPool.length > 0 ? mainPool : mappedRecipes;

  const pickPool = (candidate: PlannerSettingDTO) =>
    pool
      .filter(
        (r) => {
          if (candidate.countryScope === "Terbuka") return true;
          if (candidate.countryScope === "Indonesia")
            return r.cuisine === "Indonesia";
          // "Internasional" = hanya menu luar negeri
          return r.cuisine !== "Indonesia";
        }
      )
      .filter((r) => isRecipeBlockedReason(r, candidate) === null);

  let eligible = pickPool(setting);
  if (eligible.length === 0) {
    eligible = pickPool({ ...setting, kitchenTools: [] });
  }
  if (eligible.length === 0) {
    eligible = pickPool({ ...setting, kitchenTools: [], noFridgeMode: false });
  }
  if (eligible.length === 0) {
    eligible = pickPool({
      ...setting,
      kitchenTools: [],
      noFridgeMode: false,
      dislikedIngredients: [],
    });
  }
  if (eligible.length === 0 && setting.halalPreference === "Non-halal") {
    eligible = pool.filter((r) => r.isNonHalal);
  }
  if (eligible.length === 0) {
    const halalOk = (r: RecipeDTO) =>
      setting.halalPreference !== "Halal" || !r.isNonHalal;
    eligible = pool.filter(
      (r) => halalOk(r) && r.eatingStyles.includes(setting.eatingPreference)
    );
  }
  if (eligible.length === 0) {
    eligible = pool.filter(
      (r) => setting.halalPreference !== "Halal" || !r.isNonHalal
    );
  }
  return eligible;
}

export async function generatePlanForUser(userId: number) {
  const [
    rawSetting,
    allRecipeRows,
    staplesRaw,
    riceRaw,
    pantryRaw,
    previousPlan,
  ] = await Promise.all([
    prisma.plannerSetting.findUnique({ where: { userId } }),
    loadRecipeCatalog(),
    prisma.ingredient.findMany({
      where: { isStaple: true, slug: { not: "beras-medium" } },
    }),
    prisma.ingredient.findUnique({ where: { slug: "beras-medium" } }),
    prisma.pantryItem.findMany({
      where: { userId, status: "HAVE" },
      select: { ingredientId: true },
    }),
    prisma.mealPlan.findFirst({
      where: { userId, isActive: true },
      select: { blocks: { select: { recipeId: true } } },
    }),
  ]);
  if (!rawSetting) return;
  const recipesRaw = allRecipeRows.filter((recipe) => recipe.isPublished);

  const setting: PlannerSettingDTO = {
    id: rawSetting.id,
    userId: rawSetting.userId,
    onboardingDone: rawSetting.onboardingDone,
    peopleCount: rawSetting.peopleCount,
    mealsPerDay: rawSetting.mealsPerDay,
    batchDays: rawSetting.batchDays,
    weeklyBudgetIdr: rawSetting.weeklyBudgetIdr,
    budgetPeriodDays: rawSetting.budgetPeriodDays,
    includeRiceInBudget: rawSetting.includeRiceInBudget,
    eatingPreference: rawSetting.eatingPreference,
    dietType: rawSetting.dietType,
    countryScope: rawSetting.countryScope,
    kitchenTools: safeJsonArray(rawSetting.kitchenToolsJson),
    likedIngredients: safeJsonArray(rawSetting.likedIngredientsJson),
    dislikedIngredients: safeJsonArray(rawSetting.dislikedIngredientsJson),
    avoidAllergens: safeJsonArray(rawSetting.avoidAllergensJson),
    halalPreference: rawSetting.halalPreference,
    noFridgeMode: rawSetting.noFridgeMode,
    mainMealsOnly: rawSetting.mainMealsOnly,
    locationLabel: rawSetting.locationLabel,
    preferredStore: rawSetting.preferredStore,
  };

  const mappedRecipes: RecipeDTO[] = recipesRaw.map((r) => {
    const mappedIngredients = r.ingredients.map((ri) => ({
      id: ri.id,
      quantity: ri.quantity,
      unitNote: ri.unitNote,
      isOptional: ri.isOptional,
      ingredient: mapIngredient(ri.ingredient),
    }));
    const portions = setting.peopleCount * setting.mealsPerDay * setting.batchDays;
    const cost = calculateRecipeCost(mappedIngredients, r.baseServings, portions);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      description: r.description,
      sourceInspiration: r.sourceInspiration,
      cuisine: r.cuisine,
      isPublished: r.isPublished,
      proteinType: r.proteinType,
      mealType: r.mealType,
      baseServings: r.baseServings,
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      noFridgeSafe: r.noFridgeSafe,
      shelfLifeHoursAc: r.shelfLifeHoursAc,
      storageMethod: r.storageMethod,
      reheatGuide: r.reheatGuide,
      freshSideSuggestion: r.freshSideSuggestion,
      steps: safeJsonArray(r.stepsJson),
      hasShrimpMeat: r.hasShrimpMeat,
      hasShrimpDerivative: r.hasShrimpDerivative,
      isNonHalal: r.isNonHalal,
      eatingStyles: safeJsonArray(r.eatingStylesJson),
      dietTags: safeJsonArray(r.dietTagsJson),
      requiredTools: safeJsonArray(r.requiredToolsJson),
      allergenTags: safeJsonArray(r.allergenTagsJson),
      ingredients: mappedIngredients,
      estimatedCostPerBatchIdr: cost.proportionalCost,
      estimatedCostPerServingIdr: cost.perServingCost,
    };
  });

  const eligible = pickEligibleRecipes(mappedRecipes, setting);

  const likedLower = setting.likedIngredients.map((l) => l.toLowerCase());
  const scoreOf = (r: RecipeDTO) => {
    const diet = r.dietTags.includes(setting.dietType) ? 2 : 0;
    const like = likedLower.some((l) =>
      `${r.title} ${r.proteinType}`.toLowerCase().includes(l)
    )
      ? 1
      : 0;
    return diet + like;
  };

  const shuffleRecipes = (pool: RecipeDTO[]): RecipeDTO[] => {
    const byScore = new Map<number, RecipeDTO[]>();
    for (const r of pool) {
      const list = byScore.get(scoreOf(r)) ?? [];
      list.push(r);
      byScore.set(scoreOf(r), list);
    }
    const result: RecipeDTO[] = [];
    for (const score of [...byScore.keys()].sort((a, b) => b - a)) {
      const group = byScore.get(score)!;
      for (let i = group.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [group[i], group[j]] = [group[j], group[i]];
      }
      result.push(...group);
    }
    return result;
  };

  const schedule = buildBlocksSchedule(
    setting.batchDays,
    setting.peopleCount,
    setting.mealsPerDay
  );

  // Pilih protein beragam dulu, dengan penjaga budget berbasis total belanja.
  // Budget pengguna berlaku untuk N hari, dinormalkan ke 7 hari karena rencana bersifat mingguan.
  const budget = weeklyBudgetEquivalentIdr(setting);
  const riceIngredient =
    setting.includeRiceInBudget && riceRaw ? mapIngredient(riceRaw) : undefined;
  const stapleIngredients = staplesRaw.map(mapIngredient);
  const pantryHave = new Set(pantryRaw.map((item) => item.ingredientId));
  const totalServings = schedule.reduce(
    (sum, slot) => sum + slot.servingsCount,
    0
  );

  const packCostOf = (selection: RecipeDTO[]) =>
    buildWeeklyShopping({
      blocks: selection
        .map((recipe, index) => ({
          servingsCount: schedule[index]?.servingsCount ?? 0,
          recipe,
        }))
        .filter((block) => block.servingsCount > 0),
      riceIngredient,
      totalWeeklyPortions: totalServings,
      staples: stapleIngredients,
      pantryHave,
    }).totalPackCostIdr;

  const chosen: RecipeDTO[] = [];
  const usedProteins = new Set<string>();

  const selectOnce = (pool: RecipeDTO[]): RecipeDTO[] => {
    const result: RecipeDTO[] = [];
    const proteins = new Set<string>();
    const tryChoose = (requireNewProtein: boolean) => {
      for (const r of pool) {
        if (result.length >= schedule.length) return;
        if (requireNewProtein && proteins.has(r.proteinType)) continue;
        if (!requireNewProtein && result.some((c) => c.id === r.id)) continue;
        if (budget > 0 && packCostOf([...result, r]) > budget) continue;
        result.push(r);
        proteins.add(r.proteinType);
      }
    };
    tryChoose(true);
    tryChoose(false);
    while (result.length < schedule.length && pool.length > 0) {
      const unused = pool.filter((r) => !result.some((c) => c.id === r.id));
      const candidates = unused.length > 0 ? unused : pool;
      const affordable =
        budget > 0
          ? candidates.filter((r) => packCostOf([...result, r]) <= budget)
          : candidates;
      if (affordable.length > 0) {
        result.push(affordable[0]);
        continue;
      }
      // Tidak ada kandidat yang muat budget: pilih yang termurah (acak hanya
      // di antara harga yang sama) agar kelebihan budget sekecil mungkin.
      const scored = candidates
        .map((r) => ({ r, cost: packCostOf([...result, r]) }))
        .sort((a, b) => a.cost - b.cost);
      const cheapest = scored[0].cost;
      const tied = scored.filter((entry) => entry.cost === cheapest).slice(0, 5);
      result.push(tied[Math.floor(Math.random() * tied.length)].r);
    }
    return result;
  };

  // Menu acak harus berubah tiap kali dipicu; ulangi pilihan bila set-nya sama
  // dengan rencana sebelumnya (bisa terjadi saat budget sangat ketat).
  const keyOf = (list: RecipeDTO[]) =>
    list
      .map((r) => r.id)
      .sort((a, b) => a - b)
      .join(",");
  const previousKey = previousPlan
    ? previousPlan.blocks
        .map((b) => b.recipeId)
        .sort((a, b) => a - b)
        .join(",")
    : "";
  const selectShuffled = () => selectOnce(shuffleRecipes(eligible));

  // Bila greedy fallback tetap melewati budget, tukar salah satu menu dengan
  // kandidat lain yang lebih murah sampai total kembali masuk budget.
  const repairBudget = (list: RecipeDTO[]): RecipeDTO[] => {
    if (budget <= 0 || list.length === 0) return list;
    let best = [...list];
    let bestCost = packCostOf(best);
    if (bestCost <= budget) return best;
    for (let pass = 0; pass < 3; pass++) {
      let improved = false;
      for (let i = 0; i < best.length; i++) {
        for (const candidate of eligible) {
          if (best.some((r, idx) => idx !== i && r.id === candidate.id)) {
            continue;
          }
          if (best[i].id === candidate.id) continue;
          const trial = [...best];
          trial[i] = candidate;
          const cost = packCostOf(trial);
          if (cost < bestCost) {
            best = trial;
            bestCost = cost;
            improved = true;
            if (cost <= budget) return best;
          }
        }
      }
      if (!improved) break;
    }
    return best;
  };

  let selection = repairBudget(selectShuffled());
  for (
    let attempt = 0;
    attempt < 9 && previousKey && keyOf(selection) === previousKey;
    attempt++
  ) {
    selection = repairBudget(selectShuffled());
  }
  chosen.push(...selection);

  await prisma.mealPlan.deleteMany({ where: { userId } });
  const plan = await prisma.mealPlan.create({
    data: {
      userId,
      title: `Rencana ${setting.dietType} (${setting.eatingPreference})`,
      isActive: true,
    },
  });

  for (let i = 0; i < schedule.length; i++) {
    const s = schedule[i];
    const recipe = chosen[i];
    if (!recipe) continue;
    await prisma.mealPlanBlock.create({
      data: {
        mealPlanId: plan.id,
        blockOrder: s.blockOrder,
        label: s.label,
        daysCount: s.daysCount,
        servingsCount: s.servingsCount,
        recipeId: recipe.id,
      },
    });
  }
}

export async function estimatePlanSpendIdr(
  userId: number,
  override?: { blockId: number; recipeId: number }
): Promise<{ spend: number; budget: number; budgetDays: number }> {
  const [setting, plan, overrideRecipe, rice, staples, pantryRaw] =
    await Promise.all([
      prisma.plannerSetting.findUnique({
        where: { userId },
      }),
      prisma.mealPlan.findFirst({
        where: { userId, isActive: true },
        include: {
          blocks: {
            include: {
              recipe: {
                include: { ingredients: { include: { ingredient: true } } },
              },
            },
          },
        },
      }),
      override && Number.isInteger(override.recipeId)
        ? prisma.recipe.findUnique({
            where: { id: override.recipeId },
            include: { ingredients: { include: { ingredient: true } } },
          })
        : Promise.resolve(null),
      prisma.ingredient.findUnique({ where: { slug: "beras-medium" } }),
      prisma.ingredient.findMany({
        where: { isStaple: true, slug: { not: "beras-medium" } },
      }),
      prisma.pantryItem.findMany({
        where: { userId, status: "HAVE" },
        select: { ingredientId: true },
      }),
    ]);

  let totalServings = 0;
  const quantities = new Map<
    number,
    { qty: number; packSize: number; price: number }
  >();
  for (const block of plan?.blocks ?? []) {
    totalServings += block.servingsCount;
    const recipe =
      override && block.id === override.blockId ? overrideRecipe : block.recipe;
    if (!recipe) continue;
    const ratio = block.servingsCount / Math.max(1, recipe.baseServings);
    for (const ri of recipe.ingredients) {
      const entry = quantities.get(ri.ingredient.id) ?? {
        qty: 0,
        packSize: ri.ingredient.packSize,
        price: ri.ingredient.priceIdr,
      };
      entry.qty += ri.quantity * ratio;
      quantities.set(ri.ingredient.id, entry);
    }
  }

  const pantryHave = new Set(pantryRaw.map((item) => item.ingredientId));
  const activeRice = setting?.includeRiceInBudget !== false ? rice : null;

  if (
    activeRice &&
    totalServings > 0 &&
    activeRice.packSize > 0 &&
    !pantryHave.has(activeRice.id)
  ) {
    quantities.set(activeRice.id, {
      qty: totalServings * 125,
      packSize: activeRice.packSize,
      price: activeRice.priceIdr,
    });
  }

  for (const staple of staples) {
    if (pantryHave.has(staple.id) || staple.packSize <= 0) continue;
    const entry = quantities.get(staple.id) ?? {
      qty: 0,
      packSize: staple.packSize,
      price: staple.priceIdr,
    };
    entry.qty = Math.max(entry.qty, staple.packSize);
    quantities.set(staple.id, entry);
  }

  let spend = 0;
  for (const entry of quantities.values()) {
    if (entry.packSize > 0) {
      spend += Math.ceil(entry.qty / entry.packSize) * entry.price;
    }
  }

  return {
    spend,
    budget: setting
      ? weeklyBudgetEquivalentIdr({
          weeklyBudgetIdr: setting.weeklyBudgetIdr,
          budgetPeriodDays: setting.budgetPeriodDays,
        })
      : 0,
    budgetDays: setting?.budgetPeriodDays ?? 7,
  };
}

export async function getAppState(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, displayName: true, role: true },
  });
  if (!user) return null;

  const [
    rawSetting,
    ingredientsRaw,
    recipesRaw,
    activePlan,
    checks,
    pantryRaw,
    lastRun,
  ] = await Promise.all([
    prisma.plannerSetting.findUnique({
      where: { userId: user.id },
    }),
    loadIngredientCatalog(),
    loadRecipeCatalog(),
    prisma.mealPlan.findFirst({
      where: { userId: user.id, isActive: true },
      include: {
        blocks: {
          orderBy: { blockOrder: "asc" },
          include: {
            recipe: {
              include: {
                ingredients: {
                  include: { ingredient: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.shoppingCheck.findMany({ where: { userId: user.id } }),
    prisma.pantryItem.findMany({
      where: { userId: user.id },
      select: { ingredientId: true, status: true, updatedAt: true },
    }),
    prisma.shoppingRun.findFirst({
      where: { userId: user.id },
      orderBy: { completedAt: "desc" },
      select: {
        id: true,
        completedAt: true,
        totalIdr: true,
        itemCount: true,
      },
    }),
  ]);

  const settings: PlannerSettingDTO | null = rawSetting
    ? {
        id: rawSetting.id,
        userId: rawSetting.userId,
        onboardingDone: rawSetting.onboardingDone,
        peopleCount: rawSetting.peopleCount,
        mealsPerDay: rawSetting.mealsPerDay,
        batchDays: rawSetting.batchDays,
        weeklyBudgetIdr: rawSetting.weeklyBudgetIdr,
        budgetPeriodDays: rawSetting.budgetPeriodDays,
        includeRiceInBudget: rawSetting.includeRiceInBudget,
        eatingPreference: rawSetting.eatingPreference,
        dietType: rawSetting.dietType,
        countryScope: rawSetting.countryScope,
        kitchenTools: safeJsonArray(rawSetting.kitchenToolsJson),
        likedIngredients: safeJsonArray(rawSetting.likedIngredientsJson),
        dislikedIngredients: safeJsonArray(rawSetting.dislikedIngredientsJson),
        avoidAllergens: safeJsonArray(rawSetting.avoidAllergensJson),
        halalPreference: rawSetting.halalPreference,
        noFridgeMode: rawSetting.noFridgeMode,
        mainMealsOnly: rawSetting.mainMealsOnly,
        locationLabel: rawSetting.locationLabel,
        preferredStore: rawSetting.preferredStore,
      }
    : null;

  const checkedMap = new Map<number, boolean>(
    checks.map((c) => [c.ingredientId, c.checked])
  );
  const pantryHave = new Set(
    pantryRaw
      .filter((item) => item.status === "HAVE")
      .map((item) => item.ingredientId)
  );
  const pantryUpdatedAt = pantryRaw.reduce<string | null>((latest, item) => {
    const iso = item.updatedAt.toISOString();
    return !latest || iso > latest ? iso : latest;
  }, null);

  const portionsPerBatch = settings
    ? settings.peopleCount * settings.mealsPerDay * settings.batchDays
    : 8;

  const allRecipes: RecipeDTO[] = recipesRaw.map((r) => {
    const mappedIngredients = r.ingredients.map((ri) => ({
      id: ri.id,
      quantity: ri.quantity,
      unitNote: ri.unitNote,
      isOptional: ri.isOptional,
      ingredient: mapIngredient(ri.ingredient),
    }));
    const cost = calculateRecipeCost(
      mappedIngredients,
      r.baseServings,
      portionsPerBatch
    );

    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      description: r.description,
      sourceInspiration: r.sourceInspiration,
      cuisine: r.cuisine,
      isPublished: r.isPublished,
      proteinType: r.proteinType,
      mealType: r.mealType,
      baseServings: r.baseServings,
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      noFridgeSafe: r.noFridgeSafe,
      shelfLifeHoursAc: r.shelfLifeHoursAc,
      storageMethod: r.storageMethod,
      reheatGuide: r.reheatGuide,
      freshSideSuggestion: r.freshSideSuggestion,
      steps: safeJsonArray(r.stepsJson),
      hasShrimpMeat: r.hasShrimpMeat,
      hasShrimpDerivative: r.hasShrimpDerivative,
      isNonHalal: r.isNonHalal,
      eatingStyles: safeJsonArray(r.eatingStylesJson),
      dietTags: safeJsonArray(r.dietTagsJson),
      requiredTools: safeJsonArray(r.requiredToolsJson),
      allergenTags: safeJsonArray(r.allergenTagsJson),
      ingredients: mappedIngredients,
      estimatedCostPerBatchIdr: cost.proportionalCost,
      estimatedCostPerServingIdr: cost.perServingCost,
    };
  });

  const recipes =
    user.role === "ADMIN"
      ? allRecipes
      : allRecipes.filter((r) => {
          if (!r.isPublished) return false;
          if (settings?.countryScope === "Terbuka") return true;
          if (settings?.countryScope === "Indonesia")
            return r.cuisine === "Indonesia";
          // "Internasional" = hanya menu luar negeri
          return r.cuisine !== "Indonesia";
        });

  const ingredients = ingredientsRaw.map(mapIngredient);
  const riceIngredient =
    settings?.includeRiceInBudget !== false
      ? ingredients.find((i) => i.slug === "beras-medium")
      : undefined;

  const blocks = (activePlan?.blocks ?? []).map((b) => {
    const mappedIngredients = b.recipe.ingredients.map((ri) => ({
      id: ri.id,
      quantity: ri.quantity,
      unitNote: ri.unitNote,
      isOptional: ri.isOptional,
      ingredient: mapIngredient(ri.ingredient),
    }));
    const blockCost = calculateRecipeCost(
      mappedIngredients,
      b.recipe.baseServings,
      b.servingsCount
    );
    const fullRecipe = allRecipes.find((r) => r.id === b.recipeId)!;

    return {
      id: b.id,
      blockOrder: b.blockOrder,
      label: b.label,
      daysCount: b.daysCount,
      servingsCount: b.servingsCount,
      notes: b.notes,
      recipeId: b.recipeId,
      recipe: fullRecipe,
      estimatedBlockCostIdr: blockCost.proportionalCost,
      estimatedPerServingIdr: blockCost.perServingCost,
    };
  });

  const totalWeeklyPortions = blocks.reduce(
    (sum, b) => sum + b.servingsCount,
    0
  );

  const stapleIngredients = ingredients.filter(
    (item) => item.isStaple && item.slug !== "beras-medium"
  );

  const minimumSpendIdr = settings
    ? estimateMinimumPlanCostIdr(
        buildBlocksSchedule(
          settings.batchDays,
          settings.peopleCount,
          settings.mealsPerDay
        ).map((slot) => slot.servingsCount),
        pickEligibleRecipes(
          allRecipes.filter((r) => r.isPublished),
          settings
        ),
        riceIngredient,
        stapleIngredients
      )
    : 0;

  const shopping = {
    ...buildWeeklyShopping({
      blocks,
      checkedMap,
      riceIngredient,
      totalWeeklyPortions,
      staples: stapleIngredients,
      pantryHave,
    }),
    minimumSpendIdr,
  };

  return {
    user,
    settings,
    mealPlan: activePlan
      ? {
          id: activePlan.id,
          title: activePlan.title,
          updatedAt: activePlan.updatedAt.toISOString(),
          blocks,
          totalWeeklyPortions,
        }
      : null,
    recipes,
    ingredients,
    pantry: {
      items: pantryRaw.map(
        (item): {
          ingredientId: number;
          status: "HAVE" | "NEED";
          updatedAt: string;
        } => ({
          ingredientId: item.ingredientId,
          status: item.status === "HAVE" ? "HAVE" : "NEED",
          updatedAt: item.updatedAt.toISOString(),
        })
      ),
      updatedAt: pantryUpdatedAt,
      lastRun: lastRun
        ? {
            id: lastRun.id,
            completedAt: lastRun.completedAt.toISOString(),
            totalIdr: lastRun.totalIdr,
            itemCount: lastRun.itemCount,
          }
        : null,
    },
    shopping,
  };
}

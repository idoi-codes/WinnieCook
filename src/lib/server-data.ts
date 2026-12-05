import { prisma } from "@/lib/prisma";
import {
  buildShoppingList,
  calculateRecipeCost,
  IngredientDTO,
  isRecipeBlockedReason,
  PlannerSettingDTO,
  RecipeDTO,
  safeJsonArray,
  weeklyBudgetEquivalentIdr,
} from "@/lib/planner";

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
  riceIngredient: IngredientDTO | undefined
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
        (r) =>
          candidate.countryScope === "Terbuka" || r.cuisine === "Indonesia"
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
  const rawSetting = await prisma.plannerSetting.findUnique({
    where: { userId },
  });
  if (!rawSetting) return;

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

  const recipesRaw = await prisma.recipe.findMany({
    where: { isPublished: true },
    include: { ingredients: { include: { ingredient: true } } },
    orderBy: { id: "asc" },
  });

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
  const riceIngredient = setting.includeRiceInBudget
    ? await prisma.ingredient.findUnique({
        where: { slug: "beras-medium" },
      })
    : null;
  const totalServings = schedule.reduce(
    (sum, slot) => sum + slot.servingsCount,
    0
  );

  const packCostOf = (selection: RecipeDTO[]) => {
    const quantities = new Map<
      number,
      { qty: number; packSize: number; price: number }
    >();
    if (riceIngredient) {
      quantities.set(riceIngredient.id, {
        qty: totalServings * 125,
        packSize: riceIngredient.packSize,
        price: riceIngredient.priceIdr,
      });
    }
    selection.forEach((recipe, index) => {
      const slot = schedule[index];
      if (!slot) return;
      const ratio = slot.servingsCount / Math.max(1, recipe.baseServings);
      for (const ri of recipe.ingredients) {
        const entry = quantities.get(ri.ingredient.id) ?? {
          qty: 0,
          packSize: ri.ingredient.packSize,
          price: ri.ingredient.priceIdr,
        };
        entry.qty += ri.quantity * ratio;
        quantities.set(ri.ingredient.id, entry);
      }
    });
    let cost = 0;
    for (const entry of quantities.values()) {
      if (entry.packSize > 0) {
        cost += Math.ceil(entry.qty / entry.packSize) * entry.price;
      }
    }
    return cost;
  };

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
  const previousPlan = await prisma.mealPlan.findFirst({
    where: { userId, isActive: true },
    select: { blocks: { select: { recipeId: true } } },
  });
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

  let selection = selectShuffled();
  for (
    let attempt = 0;
    attempt < 9 && previousKey && keyOf(selection) === previousKey;
    attempt++
  ) {
    selection = selectShuffled();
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
  const setting = await prisma.plannerSetting.findUnique({
    where: { userId },
  });
  const plan = await prisma.mealPlan.findFirst({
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
  });

  const overrideRecipe =
    override && Number.isInteger(override.recipeId)
      ? await prisma.recipe.findUnique({
          where: { id: override.recipeId },
          include: { ingredients: { include: { ingredient: true } } },
        })
      : null;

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

  const rice =
    setting?.includeRiceInBudget !== false
      ? await prisma.ingredient.findUnique({
          where: { slug: "beras-medium" },
        })
      : null;
  if (rice && totalServings > 0 && rice.packSize > 0) {
    quantities.set(rice.id, {
      qty: totalServings * 125,
      packSize: rice.packSize,
      price: rice.priceIdr,
    });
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

  const rawSetting = await prisma.plannerSetting.findUnique({
    where: { userId: user.id },
  });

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

  const ingredientsRaw = await prisma.ingredient.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  const recipesRaw = await prisma.recipe.findMany({
    include: {
      ingredients: {
        include: { ingredient: true },
      },
    },
    orderBy: { id: "asc" },
  });

  const activePlan = await prisma.mealPlan.findFirst({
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
  });

  const checks = await prisma.shoppingCheck.findMany({
    where: { userId: user.id },
  });
  const checkedMap = new Map<number, boolean>(
    checks.map((c) => [c.ingredientId, c.checked])
  );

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
      : allRecipes.filter(
          (r) =>
            r.isPublished &&
            (settings?.countryScope !== "Indonesia" ||
              r.cuisine === "Indonesia")
        );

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
        riceIngredient
      )
    : 0;

  const shopping = {
    ...buildShoppingList(
      blocks.map((b) => ({
        servingsCount: b.servingsCount,
        recipe: {
          title: b.recipe.title,
          baseServings: b.recipe.baseServings,
          ingredients: b.recipe.ingredients,
        },
      })),
      checkedMap,
      riceIngredient,
      totalWeeklyPortions
    ),
    minimumSpendIdr,
  };

  return {
    user,
    settings,
    mealPlan: activePlan
      ? {
          id: activePlan.id,
          title: activePlan.title,
          blocks,
          totalWeeklyPortions,
        }
      : null,
    recipes,
    ingredients,
    shopping,
  };
}

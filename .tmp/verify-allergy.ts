import { isRecipeBlockedReason } from "../src/lib/planner";
import { prisma } from "../src/lib/prisma";
import { safeJsonArray } from "../src/lib/planner";

async function main() {
  const plan = await prisma.mealPlan.findFirst({
    where: { userId: 1, isActive: true },
    include: { blocks: { include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } } } },
  });
  const setting = await prisma.plannerSetting.findUnique({ where: { userId: 1 } });
  if (!setting) return;
  const dto = {
    id: setting.id, userId: setting.userId, onboardingDone: setting.onboardingDone,
    peopleCount: setting.peopleCount, mealsPerDay: setting.mealsPerDay, batchDays: setting.batchDays,
    weeklyBudgetIdr: setting.weeklyBudgetIdr, budgetPeriodDays: setting.budgetPeriodDays,
    eatingPreference: setting.eatingPreference, dietType: setting.dietType, countryScope: setting.countryScope,
    kitchenTools: safeJsonArray(setting.kitchenToolsJson),
    likedIngredients: safeJsonArray(setting.likedIngredientsJson),
    dislikedIngredients: safeJsonArray(setting.dislikedIngredientsJson),
    avoidAllergens: safeJsonArray(setting.avoidAllergensJson),
    halalPreference: setting.halalPreference,
    noFridgeMode: setting.noFridgeMode,
    locationLabel: setting.locationLabel, preferredStore: setting.preferredStore,
  };
  for (const b of plan?.blocks ?? []) {
    const r = b.recipe;
    const reason = isRecipeBlockedReason({
      title: r.title, description: r.description, isNonHalal: r.isNonHalal,
      noFridgeSafe: r.noFridgeSafe, eatingStyles: safeJsonArray(r.eatingStylesJson),
      requiredTools: safeJsonArray(r.requiredToolsJson), allergenTags: safeJsonArray(r.allergenTagsJson),
      ingredients: r.ingredients.map((ri) => ({ id: ri.id, quantity: ri.quantity, unitNote: ri.unitNote, isOptional: ri.isOptional,
        ingredient: { ...ri.ingredient, updatedAt: ri.ingredient.updatedAt.toISOString() } })),
    }, dto);
    console.log(b.blockOrder, r.title, '->', reason ?? 'OK');
  }
}
main().finally(() => prisma.$disconnect());

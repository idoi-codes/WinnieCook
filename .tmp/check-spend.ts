import { prisma } from "../src/lib/prisma";
import { buildShoppingList, safeJsonArray, weeklyBudgetEquivalentIdr } from "../src/lib/planner";

async function main() {
  const user = await prisma.user.findUnique({ where: { username: "qatest" } });
  if (!user) return;
  const setting = await prisma.plannerSetting.findUnique({ where: { userId: user.id } });
  const plan = await prisma.mealPlan.findFirst({
    where: { userId: user.id, isActive: true },
    include: { blocks: { orderBy: { blockOrder: "asc" }, include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } } } },
  });
  const rice = await prisma.ingredient.findUnique({ where: { slug: "beras-medium" } });
  if (!setting || !plan || !rice) return;
  const blocks = plan.blocks.map((b) => ({
    servingsCount: b.servingsCount,
    recipe: {
      title: b.recipe.title,
      baseServings: b.recipe.baseServings,
      ingredients: b.recipe.ingredients.map((ri) => ({ id: ri.id, quantity: ri.quantity, unitNote: ri.unitNote, isOptional: ri.isOptional,
        ingredient: { ...ri.ingredient, updatedAt: ri.ingredient.updatedAt.toISOString() } })),
    },
  }));
  const total = blocks.reduce((s, b) => s + b.servingsCount, 0);
  const out = buildShoppingList(blocks, new Map(), { ...rice, updatedAt: rice.updatedAt.toISOString() }, total);
  console.log("budget eq", weeklyBudgetEquivalentIdr({ weeklyBudgetIdr: setting.weeklyBudgetIdr, budgetPeriodDays: setting.budgetPeriodDays }));
  console.log("totalPack", out.totalPackCostIdr);
  for (const item of out.items) console.log(item.name, item.packsToBuy, "x", item.unitPriceIdr, "=", item.estimatedTotalIdr);
}
main().finally(() => prisma.$disconnect());

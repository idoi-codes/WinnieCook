import { prisma } from "../src/lib/prisma";

async function main() {
  const user = await prisma.user.findUnique({ where: { username: "qatest" } });
  const setting = await prisma.plannerSetting.findUnique({ where: { userId: user!.id } });
  const plan = await prisma.mealPlan.findFirst({
    where: { userId: user!.id, isActive: true },
    include: { blocks: { orderBy: { blockOrder: "asc" }, include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } } } },
  });
  const rice = await prisma.ingredient.findUnique({ where: { slug: "beras-medium" } });
  const schedule = plan!.blocks.map((b) => ({ servingsCount: b.servingsCount }));
  const totalServings = schedule.reduce((s, x) => s + x.servingsCount, 0);
  const recipes = plan!.blocks.map((b) => b.recipe);

  const packCostOf = (selection: typeof recipes) => {
    const quantities = new Map<number, { qty: number; packSize: number; price: number }>();
    if (rice) quantities.set(rice.id, { qty: totalServings * 125, packSize: rice.packSize, price: rice.priceIdr });
    selection.forEach((recipe, index) => {
      const slot = schedule[index];
      if (!slot) return;
      const ratio = slot.servingsCount / Math.max(1, recipe.baseServings);
      for (const ri of recipe.ingredients) {
        const entry = quantities.get(ri.ingredient.id) ?? { qty: 0, packSize: ri.ingredient.packSize, price: ri.ingredient.priceIdr };
        entry.qty += ri.quantity * ratio;
        quantities.set(ri.ingredient.id, entry);
      }
    });
    let cost = 0;
    for (const e of quantities.values()) if (e.packSize > 0) cost += Math.ceil(e.qty / e.packSize) * e.price;
    return cost;
  };
  for (let i = 1; i <= recipes.length; i++) {
    console.log(i, recipes[i-1].title, "cum=", packCostOf(recipes.slice(0, i)));
  }
}
main().finally(() => prisma.$disconnect());

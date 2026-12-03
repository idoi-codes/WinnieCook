import { prisma } from "../src/lib/prisma";
import { generatePlanForUser } from "../src/lib/server-data";

async function titles() {
  const user = await prisma.user.findFirst({ where: { username: "winnie" } });
  const plan = await prisma.mealPlan.findFirst({ where: { userId: user!.id, isActive: true }, include: { blocks: { orderBy: { blockOrder: "asc" }, include: { recipe: true } } } });
  return plan?.blocks.map(b => b.recipe.title).join(" | ");
}
async function main() {
  const user = await prisma.user.findFirst({ where: { username: "winnie" } });
  console.log("budget", (await prisma.plannerSetting.findFirst())?.weeklyBudgetIdr);
  for (let i = 0; i < 5; i++) {
    await generatePlanForUser(user!.id);
    console.log(i, "->", await titles());
  }
}
main().finally(() => prisma.$disconnect());

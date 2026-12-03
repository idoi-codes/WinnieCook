import { prisma } from "../src/lib/prisma";
import { generatePlanForUser } from "../src/lib/server-data";

async function main() {
  const user = await prisma.user.findUnique({ where: { username: "qatest" } });
  if (!user) throw new Error("no user");
  await generatePlanForUser(user.id);
  const setting = await prisma.plannerSetting.findUnique({ where: { userId: user.id } });
  const plan = await prisma.mealPlan.findFirst({
    where: { userId: user.id, isActive: true },
    include: { blocks: { orderBy: { blockOrder: "asc" }, include: { recipe: true } } },
  });
  console.log("budget", setting?.weeklyBudgetIdr, "days", setting?.budgetPeriodDays);
  console.log(plan?.blocks.map((b) => `${b.blockOrder}:${b.recipe.id}:${b.recipe.title}`).join("\n"));
}
main().finally(() => prisma.$disconnect());

import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import {
  estimatePlanSpendIdr,
  generatePlanForUser,
  getAppState,
} from "../src/lib/server-data";

neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
});

let failures = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ""}`);
}

async function main() {
  const users = await prisma.user.findMany({
    where: { role: "USER", setting: { isNot: null } },
    select: { id: true, username: true, setting: true },
  });
  console.log(users.map((u) => `${u.id}:${u.username} budget=${u.setting?.weeklyBudgetIdr}/${u.setting?.budgetPeriodDays}d mainOnly=${u.setting?.mainMealsOnly} rice=${u.setting?.includeRiceInBudget}`));

  const target = users.find((u) => u.username !== "winnie") ?? users[0];
  if (!target) throw new Error("no user");

  for (let round = 1; round <= 3; round++) {
    await generatePlanForUser(target.id);
    const state = await getAppState(target.id);
    if (!state?.settings || !state.mealPlan) throw new Error("state missing");
    const budget = Math.round(
      (state.settings.weeklyBudgetIdr * 7) / state.settings.budgetPeriodDays
    );
    const spend = state.shopping.totalPackCostIdr;
    const estimate = await estimatePlanSpendIdr(target.id);
    const types = state.mealPlan.blocks.map((b) => b.recipe.mealType);
    console.log(
      `\nround ${round} | spend=${spend} budget=${budget} estimate=${estimate.spend} | ${state.mealPlan.blocks
        .map((b) => `${b.label}: ${b.recipe.title}`)
        .join(" | ")}`
    );
    check(`round ${round} within budget`, spend <= budget, { spend, budget });
    check(
      `round ${round} main meals only`,
      !state.settings.mainMealsOnly || types.every((t) => t === "MAIN"),
      types
    );
    check(
      `round ${round} estimate == state spend`,
      estimate.spend === spend,
      { estimate: estimate.spend, spend }
    );
    check(
      `round ${round} sections sum == spend`,
      state.shopping.sections.reduce((sum, s) => sum + s.totalIdr, 0) === spend
    );
  }

  // A swap estimate with the current recipe should not change the spend.
  const state = await getAppState(target.id);
  const block = state?.mealPlan?.blocks[0];
  if (block) {
    const same = await estimatePlanSpendIdr(target.id, {
      blockId: block.id,
      recipeId: block.recipeId,
    });
    check("same-recipe swap estimate unchanged", same.spend === state!.shopping.totalPackCostIdr, {
      estimate: same.spend,
      state: state!.shopping.totalPackCostIdr,
    });
  }

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

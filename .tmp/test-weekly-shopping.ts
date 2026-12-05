import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { buildWeeklyShopping, type WeeklyShoppingBlock } from "../src/lib/weekly-shopping";
import { getAppState } from "../src/lib/server-data";

neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
});

let failures = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ""}`);
}

function perMenuPackCost(blocks: WeeklyShoppingBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    const map = new Map<number, { qty: number; pack: number; price: number }>();
    const ratio = block.servingsCount / Math.max(1, block.recipe.baseServings);
    for (const ri of block.recipe.ingredients) {
      const e = map.get(ri.ingredient.id) ?? {
        qty: 0,
        pack: ri.ingredient.packSize,
        price: ri.ingredient.priceIdr,
      };
      e.qty += ri.quantity * ratio;
      map.set(ri.ingredient.id, e);
    }
    for (const e of map.values()) {
      total += Math.ceil(e.qty / Math.max(1, e.pack)) * e.price;
    }
  }
  return total;
}

async function main() {
  const users = await prisma.user.findMany({
    where: { mealPlans: { some: { isActive: true } } },
    select: { id: true, username: true, role: true, setting: true },
    take: 5,
  });
  console.log("users with active plan:", users.map((u) => `${u.id}:${u.username}:${u.role}`));

  const target =
    users.find((u) => u.role === "USER" && u.setting) ?? users.find((u) => u.setting);
  if (!target) throw new Error("no user with active plan + settings");

  const state = await getAppState(target.id);
  if (!state || !state.settings || !state.mealPlan) throw new Error("state/plan missing");
  console.log(`\n== user ${target.username} (${target.id}) plan ${state.mealPlan.id}, portions ${state.mealPlan.totalWeeklyPortions} ==`);

  const blocks = state.mealPlan.blocks as unknown as WeeklyShoppingBlock[];
  const rice = state.settings.includeRiceInBudget
    ? state.ingredients.find((i) => i.slug === "beras-medium")
    : undefined;
  const staples = state.ingredients.filter((i) => i.isStaple && i.slug !== "beras-medium");
  const totalPortions = state.mealPlan.totalWeeklyPortions;

  const plain = buildWeeklyShopping({
    blocks,
    riceIngredient: rice,
    totalWeeklyPortions: totalPortions,
    staples,
  });
  const buyLines = plain.sections.flatMap((s) => s.lines);
  const sectionTotal = plain.sections.reduce((sum, s) => sum + s.totalIdr, 0);

  console.log("\n-- sections --");
  for (const s of plain.sections) {
    console.log(`${s.key}: ${s.lines.length} lines, Rp${s.totalIdr}`);
  }
  console.log(`purchase ${buyLines.length} lines, total Rp${plain.totalPackCostIdr}, essential Rp${plain.essentialTotalIdr}, recipe Rp${plain.recipeTotalIdr}`);

  check("section totals equal grand total", sectionTotal === plain.totalPackCostIdr, { sectionTotal, total: plain.totalPackCostIdr });

  const ids = buyLines.map((l) => l.ingredientId);
  check("no duplicate ingredient lines", new Set(ids).size === ids.length);

  const recipeQty = new Map<number, number>();
  for (const block of blocks) {
    const ratio = block.servingsCount / Math.max(1, block.recipe.baseServings);
    for (const ri of block.recipe.ingredients) {
      recipeQty.set(ri.ingredient.id, (recipeQty.get(ri.ingredient.id) ?? 0) + ri.quantity * ratio);
    }
  }

  let qtyMismatch = 0;
  for (const line of buyLines) {
    const expected = recipeQty.get(line.ingredientId) ?? 0;
    if (!line.isStaple && !line.isRice) {
      if (Math.abs(expected - line.quantityNeeded) > 0.11) qtyMismatch++;
    } else if (line.quantityNeeded + 0.11 < Math.max(expected, line.packSize)) {
      qtyMismatch++;
    }
    const packs = Math.ceil(line.quantityNeeded / Math.max(1, line.packSize));
    if (packs !== line.packsToBuy || packs * line.priceIdr !== line.estimatedTotalIdr) qtyMismatch++;
  }
  check("quantities/packs/prices consistent", qtyMismatch === 0, { qtyMismatch });

  const essentialIds = new Set(buyLines.filter((l) => l.isStaple || l.isRice).map((l) => l.ingredientId));
  const expectedEssentials = new Set(staples.map((s) => s.id));
  if (rice) expectedEssentials.add(rice.id);
  check(
    "all essentials included",
    [...expectedEssentials].every((id) => essentialIds.has(id)),
    { missing: [...expectedEssentials].filter((id) => !essentialIds.has(id)) }
  );

  const duplicated = perMenuPackCost(blocks);
  check("weekly total <= per-menu duplicated total", plain.totalPackCostIdr <= duplicated, {
    weekly: plain.totalPackCostIdr,
    perMenu: duplicated,
    saved: duplicated - plain.totalPackCostIdr,
  });

  check(
    "getAppState total matches rebuild",
    state.shopping.totalPackCostIdr === plain.totalPackCostIdr,
    { state: state.shopping.totalPackCostIdr, rebuilt: plain.totalPackCostIdr }
  );

  // Pantry: everything essential is at home.
  const haveSet = new Set(expectedEssentials);
  const withPantry = buildWeeklyShopping({
    blocks,
    riceIngredient: rice,
    totalWeeklyPortions: totalPortions,
    staples,
    pantryHave: haveSet,
  });
  check(
    "pantry removes essentials from buy list",
    withPantry.sections.every((s) => s.key !== "essential"),
    withPantry.sections.map((s) => s.key)
  );
  check(
    "pantry total = total - essentials",
    withPantry.totalPackCostIdr === plain.totalPackCostIdr - plain.essentialTotalIdr,
    { after: withPantry.totalPackCostIdr, expected: plain.totalPackCostIdr - plain.essentialTotalIdr }
  );
  check(
    "pantry essentials shown in have list",
    [...expectedEssentials].every((id) => withPantry.haveLines.some((l) => l.ingredientId === id))
  );

  // Pantry: one recipe protein is still at home.
  const protein = buyLines.find((l) => !l.isStaple && l.category === "Protein");
  if (protein) {
    const single = buildWeeklyShopping({
      blocks,
      riceIngredient: rice,
      totalWeeklyPortions: totalPortions,
      staples,
      pantryHave: new Set([protein.ingredientId]),
    });
    check(
      "pantry removes a single recipe ingredient",
      !single.sections.some((s) => s.lines.some((l) => l.ingredientId === protein.ingredientId)) &&
        single.haveLines.some((l) => l.ingredientId === protein.ingredientId),
      { name: protein.name }
    );
  }

  check("minimum spend computed", state.shopping.minimumSpendIdr > 0, state.shopping.minimumSpendIdr);

  const budget = Math.round((state.settings.weeklyBudgetIdr * 7) / state.settings.budgetPeriodDays);
  console.log(`\nbudget ${budget}, spend ${plain.totalPackCostIdr}, minimum ${state.shopping.minimumSpendIdr}`);
  console.log(`total if all essentials at home: ${withPantry.totalPackCostIdr}`);

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

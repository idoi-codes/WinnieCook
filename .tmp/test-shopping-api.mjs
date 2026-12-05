const base = "http://localhost:3000";
let cookie = "";
let failures = 0;
const username = `qashop${String(Date.now()).slice(-6)}`;
const password = "test1234";

function check(label, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ""}`);
}

async function req(path, method = "GET", body) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  const setCookies = res.headers.getSetCookie?.() ?? [];
  if (setCookies.length > 0) cookie = setCookies[0].split(";")[0];
  return { status: res.status, data };
}

const buyLines = (state) => state.shopping.sections.flatMap((s) => s.lines);

async function main() {
  let r = await req("/api/auth/register", "POST", {
    username,
    password,
    displayName: "QA Shop",
  });
  check("register", r.status === 200, r.status);

  r = await req("/api/settings", "PATCH", {
    onboardingDone: true,
    weeklyBudgetIdr: 400000,
    budgetPeriodDays: 7,
    peopleCount: 2,
    mealsPerDay: 2,
    batchDays: 2,
    includeRiceInBudget: true,
    mainMealsOnly: true,
  });
  check("onboarding + plan", r.status === 200 && r.data.mealPlan?.blocks?.length > 0, r.status);

  let state = r.data;
  const initialTotal = state.shopping.totalPackCostIdr;
  const essential = state.shopping.essentialTotalIdr;
  const initialLines = buyLines(state);
  console.log(`initial total=${initialTotal} essential=${essential} recipe=${state.shopping.recipeTotalIdr} lines=${initialLines.length}`);
  check("pantry empty initially", state.pantry.items.length === 0);
  check("sections sum equals total", state.shopping.sections.reduce((s, x) => s + x.totalIdr, 0) === initialTotal);
  check("no duplicate ids", new Set(initialLines.map((l) => l.ingredientId)).size === initialLines.length);
  check("essential total > 0", essential > 0);

  const stapleIds = state.ingredients
    .filter((i) => i.isStaple && i.slug !== "beras-medium")
    .map((i) => i.id);
  const riceLine = initialLines.find((l) => l.isRice);
  const essentialIds = [...stapleIds, ...(riceLine ? [riceLine.ingredientId] : [])];

  r = await req("/api/pantry", "PATCH", {
    items: essentialIds.map((ingredientId) => ({ ingredientId, status: "HAVE" })),
  });
  check("pantry save", r.status === 200 && r.data.pantry.items.length === essentialIds.length, r.status);

  state = r.data;
  check(
    "pantry lowers total by essentials",
    state.shopping.totalPackCostIdr === initialTotal - essential,
    { after: state.shopping.totalPackCostIdr, expected: initialTotal - essential }
  );
  check(
    "essential section gone",
    !state.shopping.sections.some((s) => s.key === "essential")
  );
  check(
    "have lines contain all essentials",
    essentialIds.every((id) => state.shopping.haveLines.some((l) => l.ingredientId === id))
  );

  const recipeLines = buyLines(state);
  const picks = recipeLines.slice(0, 2);
  const expectedBoughtTotal = picks.reduce((sum, l) => sum + l.estimatedTotalIdr, 0);
  for (const line of picks) {
    r = await req("/api/shopping/toggle", "POST", {
      ingredientId: line.ingredientId,
      checked: true,
    });
    check(`toggle ${line.name}`, r.status === 200, r.status);
  }
  state = r.data;
  check(
    "two checked lines recorded",
    buyLines(state).filter((l) => l.checked).length === 2
  );

  const beforeComplete = state.shopping.totalPackCostIdr;
  r = await req("/api/shopping/complete", "POST", {});
  check("complete shopping", r.status === 200, r.status);
  state = r.data;
  check("run recorded", state.pantry.lastRun?.itemCount === 2 && state.pantry.lastRun?.totalIdr === expectedBoughtTotal, state.pantry.lastRun);
  check(
    "bought items removed from list",
    !buyLines(state).some((l) => picks.some((p) => p.ingredientId === l.ingredientId))
  );
  check(
    "pantry has bought items",
    picks.every((p) => state.pantry.items.some((i) => i.ingredientId === p.ingredientId && i.status === "HAVE"))
  );
  check(
    "total reduced by bought packs",
    state.shopping.totalPackCostIdr === beforeComplete - expectedBoughtTotal,
    { after: state.shopping.totalPackCostIdr, expected: beforeComplete - expectedBoughtTotal }
  );
  check("checks reset", buyLines(state).every((l) => !l.checked));

  const again = await req("/api/shopping/complete", "POST", {});
  check("complete with zero checks rejected", again.status === 400, again.status);

  const block = state.mealPlan.blocks[0];
  const pantryUpdatedAt = state.pantry.updatedAt;
  r = await req("/api/plan", "PATCH", {
    blockId: block.id,
    recipeId: block.recipeId,
  });
  check("same-recipe plan patch", r.status === 200, r.status);
  state = r.data;
  check(
    "plan timestamp newer than pantry",
    state.mealPlan.updatedAt > pantryUpdatedAt,
    { plan: state.mealPlan.updatedAt, pantry: pantryUpdatedAt }
  );
  check(
    "swap keeps spend unchanged",
    state.shopping.totalPackCostIdr === r.data.shopping.totalPackCostIdr
  );

  console.log(`\nuser ${username} id=${state.user.id}`);
  console.log(`${failures === 0 ? "ALL API CHECKS PASSED" : `${failures} API CHECK(S) FAILED`}`);
  console.log(`CLEANUP_USER_ID=${state.user.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

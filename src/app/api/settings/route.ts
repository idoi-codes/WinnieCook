import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { generatePlanForUser, getAppState } from "@/lib/server-data";
import { isCountryScope, isDietType, isEatingPreference, isHalalPreference, ALLERGEN_VALUES } from "@/lib/preferences";

function clampInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function cleanStringArray(value: unknown, limit: number): string[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const clean = item.trim().slice(0, 40);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= limit) break;
  }
  return result;
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().slice(0, maxLength);
  return clean || null;
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    const current = await prisma.plannerSetting.findUnique({
      where: { userId: user.id },
    });
    if (!current) {
      return NextResponse.json(
        { error: en ? "Settings not found." : "Pengaturan tidak ditemukan." },
        { status: 404 }
      );
    }

    const data: Prisma.PlannerSettingUpdateInput = {};

    const peopleCount = clampInt(body.peopleCount, 1, 10);
    if (peopleCount !== null) data.peopleCount = peopleCount;

    const mealsPerDay = clampInt(body.mealsPerDay, 1, 4);
    if (mealsPerDay !== null) data.mealsPerDay = mealsPerDay;

    const batchDays = clampInt(body.batchDays, 1, 3);
    if (batchDays !== null) data.batchDays = batchDays;

    const weeklyBudgetIdr = clampInt(
      body.weeklyBudgetIdr,
      50000,
      10_000_000
    );
    if (weeklyBudgetIdr !== null) data.weeklyBudgetIdr = weeklyBudgetIdr;

    const budgetPeriodDays = clampInt(body.budgetPeriodDays, 1, 30);
    if (budgetPeriodDays !== null) {
      data.budgetPeriodDays = budgetPeriodDays;
    }

    if (typeof body.includeRiceInBudget === "boolean") {
      data.includeRiceInBudget = body.includeRiceInBudget;
    }

    if (
      typeof body.eatingPreference === "string" &&
      isEatingPreference(body.eatingPreference)
    ) {
      data.eatingPreference = body.eatingPreference;
    }

    if (typeof body.dietType === "string" && isDietType(body.dietType)) {
      data.dietType = body.dietType;
    }

    if (
      typeof body.countryScope === "string" &&
      isCountryScope(body.countryScope)
    ) {
      data.countryScope = body.countryScope;
    }

    const tools = cleanStringArray(body.kitchenTools, 12);
    if (tools !== null) data.kitchenToolsJson = JSON.stringify(tools);

    const liked = cleanStringArray(body.likedIngredients, 24);
    if (liked !== null) data.likedIngredientsJson = JSON.stringify(liked);

    const disliked = cleanStringArray(body.dislikedIngredients, 24);
    if (disliked !== null) {
      data.dislikedIngredientsJson = JSON.stringify(disliked);
    }

    const avoidAllergens = cleanStringArray(body.avoidAllergens, 12);
    if (avoidAllergens !== null) {
      data.avoidAllergensJson = JSON.stringify(
        avoidAllergens.filter((value) =>
          (ALLERGEN_VALUES as readonly string[]).includes(value)
        )
      );
    }

    if (
      typeof body.halalPreference === "string" &&
      isHalalPreference(body.halalPreference)
    ) {
      data.halalPreference = body.halalPreference;
    }

    if (typeof body.noFridgeMode === "boolean") {
      data.noFridgeMode = body.noFridgeMode;
    }
    if (typeof body.mainMealsOnly === "boolean") {
      data.mainMealsOnly = body.mainMealsOnly;
    }
    if (typeof body.onboardingDone === "boolean") {
      data.onboardingDone = body.onboardingDone;
    }

    const store = cleanText(body.preferredStore, 80);
    if (store) data.preferredStore = store;

    const location = cleanText(body.locationLabel, 80);
    if (location) data.locationLabel = location;

    const updated = await prisma.plannerSetting.update({
      where: { userId: user.id },
      data,
    });

    const planAffectingKeys = [
      "weeklyBudgetIdr",
      "budgetPeriodDays",
      "includeRiceInBudget",
      "peopleCount",
      "mealsPerDay",
      "batchDays",
      "eatingPreference",
      "dietType",
      "countryScope",
      "kitchenToolsJson",
      "likedIngredientsJson",
      "dislikedIngredientsJson",
      "avoidAllergensJson",
      "halalPreference",
      "noFridgeMode",
      "mainMealsOnly",
      "onboardingDone",
    ];
    const planAffecting = planAffectingKeys.some((key) => key in data);
    const shouldRegenerate = body.regenerate === true || planAffecting;

    if (shouldRegenerate && updated.onboardingDone) {
      await generatePlanForUser(user.id);
    } else if (peopleCount !== null || mealsPerDay !== null) {
      // Jaga porsi tiap blok tetap sesuai jumlah orang & makan per hari.
      const blocks = await prisma.mealPlanBlock.findMany({
        where: { mealPlan: { userId: user.id, isActive: true } },
      });
      for (const block of blocks) {
        await prisma.mealPlanBlock.update({
          where: { id: block.id },
          data: {
            servingsCount:
              block.daysCount * updated.peopleCount * updated.mealsPerDay,
          },
        });
      }
    }

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json(
      { error: en ? "Failed to save settings." : "Gagal menyimpan pengaturan." },
      { status: 500 }
    );
  }
}

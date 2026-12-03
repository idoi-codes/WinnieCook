import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL ?? "";
if (!connectionString) throw new Error("DATABASE_URL missing");

const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
const db = new DatabaseSync("prisma/dev.db", { readOnly: true });

function d(v: unknown): Date | undefined {
  return typeof v === "number" ? new Date(v) : undefined;
}

async function main() {
  const ingredients = db.prepare("select * from Ingredient").all() as any[];
  const recipes = db.prepare("select * from Recipe").all() as any[];
  const links = db.prepare("select * from RecipeIngredient").all() as any[];

  console.log(`source: ${ingredients.length} ingredients, ${recipes.length} recipes, ${links.length} links`);

  const ingMap = new Map<number, number>();
  let n = 0;
  for (const i of ingredients) {
    const data = {
      name: i.name,
      category: i.category,
      unit: i.unit,
      packSize: i.packSize,
      packLabel: i.packLabel,
      priceIdr: i.priceIdr,
      priceSourceName: i.priceSourceName,
      priceSourceUrl: i.priceSourceUrl,
      isVerifiedPrice: Boolean(i.isVerifiedPrice),
      isShrimpMeat: Boolean(i.isShrimpMeat),
      isShrimpDerivative: Boolean(i.isShrimpDerivative),
      notes: i.notes,
      updatedAt: d(i.updatedAt),
    };
    const row = await prisma.ingredient.upsert({
      where: { slug: i.slug },
      create: { slug: i.slug, ...data },
      update: data,
      select: { id: true },
    });
    ingMap.set(i.id, row.id);
    if (++n % 50 === 0) console.log(`ingredients ${n}/${ingredients.length}`);
  }

  const recMap = new Map<number, number>();
  n = 0;
  for (const r of recipes) {
    const data = {
      title: r.title,
      description: r.description,
      sourceInspiration: r.sourceInspiration,
      cuisine: r.cuisine,
      isPublished: Boolean(r.isPublished),
      proteinType: r.proteinType,
      baseServings: r.baseServings,
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      noFridgeSafe: Boolean(r.noFridgeSafe),
      shelfLifeHoursAc: r.shelfLifeHoursAc,
      storageMethod: r.storageMethod,
      reheatGuide: r.reheatGuide,
      freshSideSuggestion: r.freshSideSuggestion,
      stepsJson: r.stepsJson,
      hasShrimpMeat: Boolean(r.hasShrimpMeat),
      hasShrimpDerivative: Boolean(r.hasShrimpDerivative),
      isNonHalal: Boolean(r.isNonHalal),
      eatingStylesJson: r.eatingStylesJson,
      dietTagsJson: r.dietTagsJson,
      requiredToolsJson: r.requiredToolsJson,
      allergenTagsJson: r.allergenTagsJson,
      createdAt: d(r.createdAt),
    };
    const row = await prisma.recipe.upsert({
      where: { slug: r.slug },
      create: { slug: r.slug, ...data },
      update: data,
      select: { id: true },
    });
    recMap.set(r.id, row.id);
    if (++n % 50 === 0) console.log(`recipes ${n}/${recipes.length}`);
  }

  const recipeIds = [...recMap.values()];
  await prisma.recipeIngredient.deleteMany({
    where: { recipeId: { in: recipeIds } },
  });

  const mapped = links
    .map((l) => ({
      recipeId: recMap.get(l.recipeId),
      ingredientId: ingMap.get(l.ingredientId),
      quantity: l.quantity,
      unitNote: l.unitNote,
      isOptional: Boolean(l.isOptional),
    }))
    .filter((l) => l.recipeId && l.ingredientId) as {
    recipeId: number;
    ingredientId: number;
    quantity: number;
    unitNote: string;
    isOptional: boolean;
  }[];

  for (let i = 0; i < mapped.length; i += 1000) {
    await prisma.recipeIngredient.createMany({ data: mapped.slice(i, i + 1000) });
    console.log(`links ${Math.min(i + 1000, mapped.length)}/${mapped.length}`);
  }

  console.log("done");
}

main()
  .catch((e) => {
    console.error("FAILED:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

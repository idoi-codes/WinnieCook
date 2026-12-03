import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const WRITE = process.argv.includes("--write");

const NEW_INGREDIENTS = [
  {
    slug: "saffron",
    name: "Saffron",
    category: "Bumbu & Rempah",
    unit: "gram",
    packSize: 1,
    packLabel: "1 g",
    priceIdr: 35000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: false,
    notes: "Estimasi harga saffron 1 g.",
  },
  {
    slug: "air-kelapa",
    name: "Air Kelapa",
    category: "Sembako",
    unit: "ml",
    packSize: 1000,
    packLabel: "1 L",
    priceIdr: 8000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: false,
    notes: "Estimasi harga air kelapa 1 liter.",
  },
  {
    slug: "susu-bubuk",
    name: "Susu Bubuk",
    category: "Sembako",
    unit: "gram",
    packSize: 100,
    packLabel: "100 g",
    priceIdr: 20000,
    priceSourceName: "Estimasi awal — perlu verifikasi",
    isVerifiedPrice: false,
    isShrimpMeat: false,
    isShrimpDerivative: false,
    notes: "Estimasi harga susu bubuk 100 g.",
  },
];

const UPDATES: Array<{ recipe: string; ingredient: string; quantity: number; note?: string }> = [
  { recipe: "nusantara-sup-baso-ayam-enoki-plus-tahu", ingredient: "daging-ayam-ras", quantity: 300, note: "300 daging ayam giling" },
  { recipe: "nusantara-mie-ayam-uenak", ingredient: "daging-ayam-ras", quantity: 650, note: "1/2 dada ayam + 5 ceker + kulit" },
  { recipe: "nusantara-mie-ayam-uenak", ingredient: "daun-jeruk-salam", quantity: 0.1, note: "2 buah daun jeruk" },
  { recipe: "nusantara-nasi-mandi", ingredient: "lada-hitam-bubuk", quantity: 5, note: "7 butir lada hitam" },
  { recipe: "nusantara-nasi-mandi", ingredient: "kayu-manis", quantity: 8, note: "2 kayu manis ukuran 2 cm" },
  { recipe: "nusantara-udang-saus-padang-extra-pedas", ingredient: "daun-jeruk-salam", quantity: 0.1, note: "2 buah daun jeruk" },
  { recipe: "nusantara-tongseng-kambing-sumatra", ingredient: "kol", quantity: 300, note: "9 iris kol" },
  { recipe: "nusantara-pempek-dos-tanpa-ikan-isi-telur", ingredient: "cabai-rawit-merah", quantity: 30, note: "10 pcs cabe rawit" },
  { recipe: "nusantara-pempek-dos-tanpa-ikan-isi-telur", ingredient: "asam-jawa", quantity: 10, note: "1 bks asam jawa" },
  { recipe: "nusantara-perkedel-tahu-simple", ingredient: "lada-hitam-bubuk", quantity: 2, note: "6 butir merica" },
];

async function main() {
  if (WRITE) {
    for (const item of NEW_INGREDIENTS) {
      await prisma.ingredient.upsert({ where: { slug: item.slug }, update: item, create: item });
    }
  }

  const ing = new Map((await prisma.ingredient.findMany()).map((i) => [i.slug, i]));

  for (const u of UPDATES) {
    const recipe = await prisma.recipe.findUnique({ where: { slug: u.recipe } });
    const ingredient = ing.get(u.ingredient);
    if (!recipe || !ingredient) {
      console.log("SKIP", u.recipe, u.ingredient, !recipe ? "recipe?" : "ingredient?");
      continue;
    }
    const existing = await prisma.recipeIngredient.findUnique({
      where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: ingredient.id } },
    });
    console.log(`${WRITE ? "SET" : "DRY"} ${u.recipe} | ${u.ingredient} = ${u.quantity}${ingredient.unit}`);
    if (!WRITE) continue;
    if (existing) {
      await prisma.recipeIngredient.update({
        where: { id: existing.id },
        data: { quantity: u.quantity, unitNote: u.note ?? existing.unitNote },
      });
    } else {
      await prisma.recipeIngredient.create({
        data: {
          recipeId: recipe.id,
          ingredientId: ingredient.id,
          quantity: u.quantity,
          unitNote: u.note ?? "",
        },
      });
    }
  }

  const removals = [
    { recipe: "nusantara-nasi-mandi", ingredient: "telur-ayam-ras" },
  ];
  for (const r of removals) {
    const recipe = await prisma.recipe.findUnique({ where: { slug: r.recipe } });
    const ingredient = ing.get(r.ingredient);
    if (!recipe || !ingredient) continue;
    console.log(`${WRITE ? "DEL" : "DRY-DEL"} ${r.recipe} | ${r.ingredient}`);
    if (WRITE) {
      await prisma.recipeIngredient.deleteMany({
        where: { recipeId: recipe.id, ingredientId: ingredient.id },
      });
    }
  }

  const recipe = await prisma.recipe.findUnique({ where: { slug: "nusantara-nasi-mandi" } });
  const susuUht = ing.get("susu-uht");
  const susuBubuk = WRITE
    ? await prisma.ingredient.findUnique({ where: { slug: "susu-bubuk" } })
    : ing.get("susu-bubuk");
  const hasSusuBubuk =
    recipe && susuBubuk
      ? await prisma.recipeIngredient.findUnique({
          where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: susuBubuk.id } },
        })
      : null;
  if (recipe && susuUht && susuBubuk && !hasSusuBubuk) {
    console.log(`${WRITE ? "REPLACE" : "DRY-REPLACE"} nusantara-nasi-mandi | susu-uht -> susu-bubuk 27g`);
    if (WRITE) {
      const row = await prisma.recipeIngredient.findUnique({
        where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: susuUht.id } },
      });
      if (row) {
        await prisma.recipeIngredient.update({
          where: { id: row.id },
          data: { ingredientId: susuBubuk.id, quantity: 27, unitNote: "1 sachet susu bubuk (27 gr)" },
        });
      } else {
        await prisma.recipeIngredient.create({
          data: {
            recipeId: recipe.id,
            ingredientId: susuBubuk.id,
            quantity: 27,
            unitNote: "1 sachet susu bubuk (27 gr)",
          },
        });
      }
      const saffron = await prisma.ingredient.findUnique({ where: { slug: "saffron" } });
      if (saffron) {
        await prisma.recipeIngredient.upsert({
          where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: saffron.id } },
          update: { quantity: 0.5, unitNote: "20 ml air seduhan saffron" },
          create: {
            recipeId: recipe.id,
            ingredientId: saffron.id,
            quantity: 0.5,
            unitNote: "20 ml air seduhan saffron",
          },
        });
      }
      const asam = ing.get("asam-jawa");
      if (asam) {
        await prisma.recipeIngredient.upsert({
          where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: asam.id } },
          update: {},
          create: {
            recipeId: recipe.id,
            ingredientId: asam.id,
            quantity: 20,
            unitNote: "20 ml air asem jawa",
          },
        });
      }
    }
  }

  if (!WRITE) console.log("\nJalankan dengan --write untuk menyimpan.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

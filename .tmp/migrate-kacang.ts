import { PrismaClient } from "@prisma/client";

const NUSANTARA = [
  "nusantara-lodeh-tkl-tempe-kacang-panjang-labu-siam",
  "nusantara-gulai-ikan-tuna",
  "nusantara-68-sarden-tumis-kacang-panjang",
  "nusantara-tempe-orek-kacang-panjang",
  "nusantara-spaghetti-sarden-homemade-sederhana-ala-anto",
  "nusantara-lodeh-labu-siam-kacang-panjang-ayam-telur-dan-tahu",
  "nusantara-tumis-tempe-kacang-panjang-makyus",
];

async function main() {
  const prisma = new PrismaClient();
  const polong = await prisma.ingredient.findUnique({ where: { slug: "kacang-polong" } });
  const panjang = await prisma.ingredient.findUnique({ where: { slug: "kacang-panjang" } });
  if (!polong || !panjang) throw new Error("kacang master missing");
  for (const slug of NUSANTARA) {
    const recipe = await prisma.recipe.findUnique({ where: { slug }, select: { id: true } });
    if (!recipe) {
      console.log(`skip (no recipe) ${slug}`);
      continue;
    }
    const existing = await prisma.recipeIngredient.findUnique({
      where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: panjang.id } },
    });
    if (existing) {
      console.log(`skip (already has panjang) ${slug}`);
      continue;
    }
    const res = await prisma.recipeIngredient.updateMany({
      where: { recipeId: recipe.id, ingredientId: polong.id },
      data: { ingredientId: panjang.id },
    });
    console.log(`moved ${res.count} row(s) in ${slug}`);
  }
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});

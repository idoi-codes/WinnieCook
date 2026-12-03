import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const slugs = [
  "nusantara-kalio-talua-telur-dan-tempe-pr-recookmasakanawalant",
  "nusantara-soto-ayam-kuah-santan",
  "nusantara-rendang-simpel-kitaberbagi",
];

async function main() {
  const kelapa = await prisma.ingredient.findUnique({ where: { slug: "kelapa-parut" } });
  if (!kelapa) throw new Error("kelapa-parut not found");
  const result = await prisma.recipeIngredient.deleteMany({
    where: { recipe: { slug: { in: slugs } }, ingredientId: kelapa.id },
  });
  console.log("deleted", result.count);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

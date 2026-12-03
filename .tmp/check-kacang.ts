import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  for (const slug of ["kacang-polong", "kacang-panjang"]) {
    const ing = await prisma.ingredient.findUnique({ where: { slug } });
    if (!ing) {
      console.log(`${slug}: missing`);
      continue;
    }
    const rows = await prisma.recipeIngredient.findMany({
      where: { ingredientId: ing.id },
      include: { recipe: { select: { slug: true, title: true } } },
    });
    console.log(`\n${slug} used in ${rows.length} recipes`);
    for (const r of rows) console.log(`  - ${r.recipe.slug} | ${r.quantity} | ${r.unitNote}`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

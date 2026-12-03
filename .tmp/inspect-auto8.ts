import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  const total = await prisma.ingredient.count();
  console.log("total ingredients:", total);
  const ings = await prisma.ingredient.findMany({
    where: {
      OR: [
        { slug: { contains: "kari" } },
        { slug: { contains: "pepaya" } },
        { slug: { contains: "kedondong" } },
        { slug: { contains: "rumput" } },
        { slug: { contains: "nori" } },
        { slug: { contains: "ikan-" } },
        { slug: "kacang" },
      ],
    },
    include: { _count: { select: { recipeItems: true } } },
  });
  for (const ing of ings) {
    console.log(`${ing.slug} | ${ing.name} | ${ing.unit} | pack ${ing.packSize} Rp${ing.priceIdr} | used in ${ing._count.recipeItems}`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  const groups = await prisma.recipe.groupBy({
    by: ["isPublished"],
    _count: { _all: true },
  });
  console.log("published groups:", groups);
  const byPrefix = await prisma.$queryRawUnsafe<{ prefix: string; total: bigint; published: bigint }[]>(
    `SELECT CASE
       WHEN slug LIKE 'nusantara-%' THEN 'nusantara'
       WHEN slug LIKE 'mealdb-%' THEN 'mealdb'
       ELSE 'seed' END AS prefix,
       COUNT(*) AS total,
       SUM(isPublished) AS published
     FROM Recipe GROUP BY prefix`
  );
  for (const row of byPrefix) console.log(row.prefix, Number(row.total), "published:", Number(row.published));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

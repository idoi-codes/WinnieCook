import { PrismaClient } from "@prisma/client";

const SLUGS = [
  "jamur-kuping",
  "daun-melinjo",
  "petis-udang",
  "saffron",
  "air-kelapa",
  "susu-bubuk",
  "daun-kari",
  "daun-pepaya",
  "daun-kedondong",
  "rumput-laut",
  "nori",
  "kacang",
  "ikan-bawal-laut",
  "ikan-mas",
];

async function main() {
  const prisma = new PrismaClient();
  for (const slug of SLUGS) {
    const row = await prisma.ingredient.findUnique({
      where: { slug },
      include: { _count: { select: { recipeItems: true } } },
    });
    if (!row) {
      console.log(`${slug}: (belum ada)`);
      continue;
    }
    console.log(
      `${slug} | ${row.name} | cat=${row.category} | unit=${row.unit} | pack=${row.packSize} ${row.packLabel ?? ""} | Rp${row.priceIdr} | verified=${row.isVerifiedPrice} | used=${row._count.recipeItems}`
    );
  }
  const kacangish = await prisma.ingredient.findMany({
    where: { OR: [{ slug: { contains: "kacang" } }, { name: { contains: "kacang", } }] },
    select: { slug: true, name: true, unit: true, packSize: true, priceIdr: true },
  });
  console.log("\nSlug mengandung 'kacang':");
  for (const r of kacangish) console.log(`  ${r.slug} | ${r.name} | ${r.unit} ${r.packSize} Rp${r.priceIdr}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  const rows = await prisma.ingredient.findMany({
    where: { slug: { in: ["tepung-bumbu", "tepung-terigu", "tepung-tapioka", "maizena"] } },
  });
  for (const r of rows) {
    console.log(r.slug, "|", r.name, "|", r.unit, "| pack", r.packSize, "| Rp", r.priceIdr);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

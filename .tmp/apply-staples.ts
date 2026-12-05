import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
});

const STAPLES = [
  "minyak-goreng-minyakita",
  "gula-pasir",
  "garam",
  "bawang-merah",
  "bawang-putih",
  "kecap-manis",
  "lada-hitam-bubuk",
];

async function main() {
  await prisma.ingredient.upsert({
    where: { slug: "garam" },
    update: {
      name: "Garam",
      category: "Sembako",
      unit: "gram",
      packSize: 250,
      packLabel: "250 g",
      priceIdr: 4000,
      priceSourceName: "Estimasi pasar tradisional",
      isStaple: true,
    },
    create: {
      slug: "garam",
      name: "Garam",
      category: "Sembako",
      unit: "gram",
      packSize: 250,
      packLabel: "250 g",
      priceIdr: 4000,
      priceSourceName: "Estimasi pasar tradisional",
      isStaple: true,
      notes: "Bumbu dasar wajib; dibeli sekali per minggu.",
    },
  });
  await prisma.ingredient.updateMany({
    where: { isStaple: true, slug: { notIn: STAPLES } },
    data: { isStaple: false },
  });
  await prisma.ingredient.updateMany({
    where: { slug: { in: STAPLES } },
    data: { isStaple: true },
  });
  const rows = await prisma.ingredient.findMany({
    where: { isStaple: true },
    select: { slug: true, name: true, packLabel: true, priceIdr: true },
    orderBy: { id: "asc" },
  });
  console.log(rows);
}

main().finally(() => prisma.$disconnect());

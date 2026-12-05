import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const ings = await prisma.ingredient.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
  const byCat: Record<string, number> = {};
  for (const i of ings) byCat[i.category] = (byCat[i.category] ?? 0) + 1;
  console.log(byCat);
  for (const i of ings) {
    console.log(`${i.category} | ${i.slug} | ${i.name} | ${i.packLabel} ${i.packSize}${i.unit} | Rp${i.priceIdr}`);
  }
}
main().finally(() => prisma.$disconnect());

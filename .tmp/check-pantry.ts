import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });
async function main(){
  const rows = await prisma.pantryItem.findMany({ include: { ingredient: { select: { name: true } } } });
  console.log(rows.map(r=>({user:r.userId,ing:r.ingredient.name,status:r.status})));
  const runs = await prisma.shoppingRun.findMany();
  console.log("runs", runs.length, runs.slice(-2));
}
main().finally(()=>prisma.$disconnect());

import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { getAppState } from "../src/lib/server-data";
neonConfig.webSocketConstructor = ws;
const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });
async function t(label: string, fn: () => Promise<unknown>) { const s=Date.now(); const v=await fn(); console.log(label, Date.now()-s, "ms"); return v; }
async function main(){
  await t("connect/user", ()=>prisma.user.findUnique({where:{id:6}}));
  await t("settings", ()=>prisma.plannerSetting.findUnique({where:{userId:6}}));
  const ing = await t("ingredients", ()=>prisma.ingredient.findMany());
  const rec = await t("recipes+ingredients", ()=>prisma.recipe.findMany({include:{ingredients:{include:{ingredient:true}}}}));
  await t("plan", ()=>prisma.mealPlan.findFirst({where:{userId:6,isActive:true},include:{blocks:{include:{recipe:{include:{ingredients:{include:{ingredient:true}}}}}}}}));
  await t("checks+pantry+run", ()=>Promise.all([prisma.shoppingCheck.findMany({where:{userId:6}}),prisma.pantryItem.findMany({where:{userId:6}}),prisma.shoppingRun.findFirst({where:{userId:6}})]));
  console.log("counts", ing.length, rec.length);
  await t("getAppState", ()=>getAppState(6));
  await t("getAppState 2", ()=>getAppState(6));
}
main().finally(()=>prisma.$disconnect());

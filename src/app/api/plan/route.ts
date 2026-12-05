import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { formatIdr } from "@/lib/planner";
import {
  estimatePlanSpendIdr,
  generatePlanForUser,
  getAppState,
} from "@/lib/server-data";

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    if (body.action === "auto_plan") {
      await generatePlanForUser(user.id);
      return NextResponse.json(await getAppState(user.id));
    }

    const { blockId, recipeId, servingsCount, daysCount } = body as {
      blockId: number;
      recipeId?: number;
      servingsCount?: number;
      daysCount?: number;
    };

    if (!Number.isInteger(blockId)) {
      return NextResponse.json(
        { error: en ? "blockId is required." : "blockId wajib diisi." },
        { status: 400 }
      );
    }

    const block = await prisma.mealPlanBlock.findFirst({
      where: { id: blockId, mealPlan: { userId: user.id } },
    });
    if (!block) {
      return NextResponse.json(
        { error: en ? "Meal block not found." : "Blok menu tidak ditemukan." },
        { status: 404 }
      );
    }

    const updateData: {
      recipeId?: number;
      servingsCount?: number;
      daysCount?: number;
    } = {};

    if (Number.isInteger(recipeId)) {
      const targetRecipeId = recipeId as number;
      const recipe = await prisma.recipe.findUnique({
        where: { id: targetRecipeId },
        select: { id: true, isPublished: true },
      });
      if (!recipe || !recipe.isPublished) {
        return NextResponse.json(
          { error: en ? "Recipe unavailable." : "Resep tidak tersedia." },
          { status: 404 }
        );
      }
      const [current, next] = await Promise.all([
        estimatePlanSpendIdr(user.id),
        estimatePlanSpendIdr(user.id, {
          blockId: block.id,
          recipeId: targetRecipeId,
        }),
      ]);
      const ceiling = Math.max(next.budget, current.spend);
      if (next.budget > 0 && next.spend > ceiling) {
        return NextResponse.json(
          {
            error: en
              ? `That menu brings the estimate to ${formatIdr(
                  next.spend
                )}, above the safe limit of ${formatIdr(
                  ceiling
                )} (budget ${formatIdr(next.budget)} for ${next.budgetDays} days). Pick a menu that costs the same or less.`
              : `Menu itu membuat estimasi belanja ${formatIdr(
                  next.spend
                )}, lebih tinggi dari batas aman ${formatIdr(
                  ceiling
                )} (budget ${formatIdr(next.budget)} untuk ${next.budgetDays} hari). Pilih menu yang sama atau lebih murah.`,
          },
          { status: 400 }
        );
      }
      updateData.recipeId = targetRecipeId;
    }
    if (typeof servingsCount === "number" && servingsCount > 0) {
      updateData.servingsCount = Math.min(
        200,
        Math.round(servingsCount)
      );
    }
    if (typeof daysCount === "number" && daysCount > 0) {
      updateData.daysCount = Math.min(7, Math.round(daysCount));
    }

    await prisma.mealPlanBlock.update({
      where: { id: block.id },
      data: updateData,
    });
    await prisma.mealPlan.update({
      where: { id: block.mealPlanId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("PATCH /api/plan error:", err);
    return NextResponse.json(
      { error: en ? "Failed to update the meal plan." : "Gagal memperbarui meal plan." },
      { status: 500 }
    );
  }
}

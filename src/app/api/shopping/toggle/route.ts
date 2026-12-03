import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppState } from "@/lib/server-data";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const en = body.lang === "en";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    if (body.resetAll) {
      await prisma.shoppingCheck.deleteMany({ where: { userId: user.id } });
      return NextResponse.json(await getAppState(user.id));
    }

    const { ingredientId, checked } = body as {
      ingredientId: number;
      checked: boolean;
    };

    if (!Number.isInteger(ingredientId)) {
      return NextResponse.json(
        { error: en ? "Invalid ingredientId." : "ingredientId tidak valid." },
        { status: 400 }
      );
    }

    await prisma.shoppingCheck.upsert({
      where: {
        userId_ingredientId: { userId: user.id, ingredientId },
      },
      update: { checked: Boolean(checked) },
      create: {
        userId: user.id,
        ingredientId,
        checked: Boolean(checked),
      },
    });

    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("POST /api/shopping/toggle error:", err);
    return NextResponse.json(
      { error: en ? "Failed to update the shopping status." : "Gagal mengubah status belanja." },
      { status: 500 }
    );
  }
}

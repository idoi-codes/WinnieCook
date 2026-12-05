import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAppState, invalidateCatalogCache } from "@/lib/server-data";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Hanya admin yang dapat mengelola menu." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const recipeId = Number(id);
    if (!Number.isInteger(recipeId)) {
      return NextResponse.json(
        { error: "ID resep tidak valid." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const data: { isPublished?: boolean } = {};
    if (typeof body.isPublished === "boolean") {
      data.isPublished = body.isPublished;
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "Tidak ada perubahan yang dikirim." },
        { status: 400 }
      );
    }

    await prisma.recipe.update({ where: { id: recipeId }, data });
    invalidateCatalogCache("recipes");
    return NextResponse.json(await getAppState(user.id));
  } catch (err) {
    console.error("PATCH /api/admin/recipes/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui resep." },
      { status: 500 }
    );
  }
}

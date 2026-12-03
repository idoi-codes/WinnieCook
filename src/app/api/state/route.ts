import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAppState } from "@/lib/server-data";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    const data = await getAppState(user.id);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/state error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data aplikasi." },
      { status: 500 }
    );
  }
}

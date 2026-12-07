import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  const { data, error } = await auth.admin.rpc("historial_vales_completo");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ vales: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

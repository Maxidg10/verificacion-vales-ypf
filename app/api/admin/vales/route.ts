import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  const { data, error } = await auth.caller.rpc("historial_vales_completo");
  if (error) {
    console.error("[api/admin/vales] RPC historial_vales_completo failed", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return NextResponse.json(
      { error: "No se pudo cargar el historial de vales.", code: error.code || "RPC_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json({ vales: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

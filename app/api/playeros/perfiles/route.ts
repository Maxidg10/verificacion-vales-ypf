import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    return NextResponse.json({ error: "No se pudo cargar la lista de playeros." }, { status: 503 });
  }

  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await admin
    .from("operarios")
    .select("codigo,nombre")
    .eq("activo", true)
    .order("nombre");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const perfiles = (data || []).map((profile) => ({ codigo: String(profile.codigo), nombre: profile.nombre }));
  return NextResponse.json({ perfiles }, { headers: { "Cache-Control": "no-store" } });
}

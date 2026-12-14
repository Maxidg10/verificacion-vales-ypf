import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isPlayerosPinEnabled } from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    return NextResponse.json({ error: "No se pudo cargar la lista de playeros." }, { status: 503 });
  }

  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const pinEnabled = isPlayerosPinEnabled();
  const [profilesResult, pinAccessResult] = await Promise.all([
    admin.from("operarios").select("codigo,nombre,auth_user_id").eq("activo", true).order("nombre"),
    pinEnabled ? admin.from("playeros_pin_access").select("auth_user_id,configured") : Promise.resolve(null),
  ]);
  if (profilesResult.error) return NextResponse.json({ error: profilesResult.error.message }, { status: 400 });

  const configuredIds = new Set(
    pinAccessResult && !pinAccessResult.error
      ? (pinAccessResult.data || []).filter((access) => access.configured).map((access) => access.auth_user_id)
      : [],
  );
  const perfiles = (profilesResult.data || []).map((profile) => {
    const result: { codigo: string; nombre: string; pinMode?: "password" | "setup" | "pin" } = {
      codigo: String(profile.codigo),
      nombre: profile.nombre,
    };
    if (!pinEnabled) result.pinMode = "password";
    else if (profile.auth_user_id && pinAccessResult && !pinAccessResult.error) {
      result.pinMode = configuredIds.has(profile.auth_user_id) ? "pin" : "setup";
    }
    return result;
  });
  return NextResponse.json({ perfiles }, { headers: { "Cache-Control": "no-store" } });
}

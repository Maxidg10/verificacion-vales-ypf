import { NextRequest, NextResponse } from "next/server";
import { createPlayerosPinClients, isPlayerosPinEnabled } from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  try {
    const { admin, auth } = createPlayerosPinClients();
    let codigo = request.nextUrl.searchParams.get("codigo")?.trim() || "";
    const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

    if (accessToken) {
      const { data: userData, error: userError } = await auth.auth.getUser(accessToken);
      if (userError || !userData.user) return json({ error: "La sesión venció. Volvé a ingresar." }, 401);
      const { data: profile, error: profileError } = await admin
        .from("operarios")
        .select("codigo,activo")
        .eq("auth_user_id", userData.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile || !profile.activo) return json({ error: "El acceso de playero no está habilitado." }, 403);
      codigo = String(profile.codigo).trim();
    }

    if (!codigo) return json({ error: "Falta el código de operario." }, 400);
    if (!isPlayerosPinEnabled()) return json({ mode: "password", configured: false });

    const { data: profile, error: profileError } = await admin
      .from("operarios")
      .select("auth_user_id,activo")
      .eq("codigo", codigo)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || !profile.activo || !profile.auth_user_id) {
      return json({ error: "El acceso de playero no está habilitado." }, 404);
    }

    const { data: pinAccess, error: pinError } = await admin
      .from("playeros_pin_access")
      .select("configured")
      .eq("auth_user_id", profile.auth_user_id)
      .maybeSingle();
    if (pinError) throw pinError;

    const configured = pinAccess?.configured === true;
    return json({ mode: configured ? "pin" : "setup", configured });
  } catch {
    return json({ error: "No se pudo consultar el estado de acceso. Revisá la configuración del sistema." }, 503);
  }
}

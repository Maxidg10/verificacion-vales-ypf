import { NextRequest, NextResponse } from "next/server";
import {
  clearPlayerosPinAttempts,
  createPlayerosPinClients,
  derivePlayerosAuthPassword,
  getPlayerosClientIp,
  getPlayerosPinPepper,
  isFourDigitPin,
  isPlayerosPinEnabled,
  PLAYEROS_PIN_ERROR,
  reservePlayerosPinAttempt,
} from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let body: { codigo?: string; pin?: string };
  try { body = await request.json(); } catch { return json({ error: "Solicitud inválida." }, 400); }

  const codigo = body.codigo?.trim() || "";
  if (!isPlayerosPinEnabled()) return json({ error: PLAYEROS_PIN_ERROR }, 401);
  if (!isFourDigitPin(body.pin)) return json({ error: "El PIN debe tener exactamente 4 números." }, 400);

  try {
    const pepper = getPlayerosPinPepper();
    const { admin, auth } = createPlayerosPinClients();
    const clientIp = getPlayerosClientIp(request);
    const { data: profile, error: profileError } = await admin
      .from("operarios")
      .select("auth_user_id,activo")
      .eq("codigo", codigo)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile || !profile.activo || !profile.auth_user_id) {
      const attempt = await reservePlayerosPinAttempt(admin, codigo, clientIp, pepper, false);
      if (!attempt.allowed) return json({ error: "Demasiados intentos. Esperá 15 minutos y volvé a probar." }, 429);
      return json({ error: PLAYEROS_PIN_ERROR }, 401);
    }

    const attempt = await reservePlayerosPinAttempt(admin, profile.auth_user_id, clientIp, pepper, true);
    if (!attempt.allowed) return json({ error: "Demasiados intentos. Esperá 15 minutos y volvé a probar." }, 429);

    const { data: pinAccess, error: pinError } = await admin
      .from("playeros_pin_access")
      .select("configured")
      .eq("auth_user_id", profile.auth_user_id)
      .maybeSingle();
    if (pinError) throw pinError;
    if (!pinAccess?.configured) return json({ error: PLAYEROS_PIN_ERROR }, 401);

    const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.auth_user_id);
    if (userError || !userData.user?.email) return json({ error: PLAYEROS_PIN_ERROR }, 401);

    const password = derivePlayerosAuthPassword(profile.auth_user_id, body.pin, pepper);
    const { data: authData, error: authError } = await auth.auth.signInWithPassword({
      email: userData.user.email,
      password,
    });
    if (authError || !authData.session || authData.user.id !== profile.auth_user_id) {
      return json({ error: PLAYEROS_PIN_ERROR }, 401);
    }

    await clearPlayerosPinAttempts(admin, attempt.accountKey, attempt.ipKey).catch(() => undefined);
    return json({
      session: {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      },
    });
  } catch {
    return json({ error: "No se pudo validar el acceso. Revisá la configuración del sistema." }, 503);
  }
}

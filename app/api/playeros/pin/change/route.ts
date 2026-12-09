import { NextRequest, NextResponse } from "next/server";
import {
  clearPlayerosPinAttempts,
  createPlayerosPinClients,
  derivePlayerosAuthPassword,
  getPlayerosClientIp,
  getPlayerosPinPepper,
  isFourDigitPin,
  isPilotCode,
  PLAYEROS_PIN_ERROR,
  reservePlayerosPinAttempt,
} from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return json({ error: "Iniciá sesión para cambiar el PIN." }, 401);

  let body: { currentPin?: string; newPin?: string; repeatPin?: string };
  try { body = await request.json(); } catch { return json({ error: "Solicitud inválida." }, 400); }
  if (!isFourDigitPin(body.currentPin) || !isFourDigitPin(body.newPin) || !isFourDigitPin(body.repeatPin)) {
    return json({ error: "Cada PIN debe tener exactamente 4 números." }, 400);
  }
  if (body.newPin !== body.repeatPin) return json({ error: "Los PIN nuevos no coinciden." }, 400);
  if (body.currentPin === body.newPin) return json({ error: "Elegí un PIN diferente al actual." }, 400);

  try {
    const pepper = getPlayerosPinPepper();
    const { admin, auth } = createPlayerosPinClients();
    const { data: userData, error: userError } = await auth.auth.getUser(accessToken);
    if (userError || !userData.user) return json({ error: "La sesión venció. Volvé a ingresar." }, 401);

    const { data: profile, error: profileError } = await admin
      .from("operarios")
      .select("codigo,activo,auth_user_id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || !profile.activo || profile.auth_user_id !== userData.user.id || !isPilotCode(String(profile.codigo))) {
      return json({ error: "El cambio de PIN no está habilitado para este perfil." }, 403);
    }

    const attempt = await reservePlayerosPinAttempt(admin, userData.user.id, getPlayerosClientIp(request), pepper, true);
    if (!attempt.allowed) return json({ error: "Demasiados intentos. Esperá 15 minutos y volvé a probar." }, 429);

    const { data: pinAccess, error: pinError } = await admin
      .from("playeros_pin_access")
      .select("configured")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();
    if (pinError) throw pinError;
    if (!pinAccess?.configured || !userData.user.email) return json({ error: PLAYEROS_PIN_ERROR }, 401);

    const currentPassword = derivePlayerosAuthPassword(userData.user.id, body.currentPin, pepper);
    const { error: verifyError } = await auth.auth.signInWithPassword({
      email: userData.user.email,
      password: currentPassword,
    });
    if (verifyError) return json({ error: "El PIN actual no es correcto." }, 401);

    const nextPassword = derivePlayerosAuthPassword(userData.user.id, body.newPin, pepper);
    const { error: updateError } = await admin.auth.admin.updateUserById(userData.user.id, { password: nextPassword });
    if (updateError) return json({ error: "No se pudo guardar el nuevo PIN." }, 400);

    const { data: sessionData, error: sessionError } = await auth.auth.signInWithPassword({
      email: userData.user.email,
      password: nextPassword,
    });
    if (sessionError || !sessionData.session || sessionData.user.id !== userData.user.id) {
      return json({ error: "El PIN se actualizó. Ingresá nuevamente con el PIN nuevo." }, 503);
    }

    await clearPlayerosPinAttempts(admin, attempt.accountKey, attempt.ipKey).catch(() => undefined);
    return json({
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
      },
    });
  } catch {
    return json({ error: "No se pudo cambiar el PIN. Revisá la configuración del sistema." }, 503);
  }
}

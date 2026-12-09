import { randomUUID } from "node:crypto";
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

async function releaseSetup(admin: ReturnType<typeof createPlayerosPinClients>["admin"], authUserId: string, setupToken: string) {
  await admin
    .from("playeros_pin_access")
    .update({ setup_token: null, setup_started_at: null, updated_at: new Date().toISOString() })
    .eq("auth_user_id", authUserId)
    .eq("setup_token", setupToken)
    .eq("configured", false);
}

export async function POST(request: NextRequest) {
  let body: { codigo?: string; currentPassword?: string; pin?: string; repeatPin?: string };
  try { body = await request.json(); } catch { return json({ error: "Solicitud inválida." }, 400); }

  const codigo = body.codigo?.trim() || "";
  if (!isPlayerosPinEnabled()) return json({ error: PLAYEROS_PIN_ERROR }, 401);
  if (!body.currentPassword || typeof body.currentPassword !== "string") {
    return json({ error: "Ingresá tu contraseña actual para registrar el PIN por primera vez." }, 400);
  }
  if (!isFourDigitPin(body.pin) || !isFourDigitPin(body.repeatPin)) {
    return json({ error: "El PIN debe tener exactamente 4 números." }, 400);
  }
  if (body.pin !== body.repeatPin) return json({ error: "Los PIN no coinciden." }, 400);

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
    if (pinAccess?.configured) return json({ error: "El PIN ya está configurado. Ingresá con tu PIN o cambiálo desde tu perfil." }, 409);

    const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.auth_user_id);
    if (userError || !userData.user?.email) return json({ error: PLAYEROS_PIN_ERROR }, 401);

    const { data: verified, error: passwordError } = await auth.auth.signInWithPassword({
      email: userData.user.email,
      password: body.currentPassword,
    });
    if (passwordError || !verified.user || verified.user.id !== profile.auth_user_id) {
      return json({ error: "La contraseña actual no es correcta." }, 401);
    }

    const setupToken = randomUUID();
    const { data: claimed, error: claimError } = await admin.rpc("claim_playeros_pin_setup", {
      p_auth_user_id: profile.auth_user_id,
      p_setup_token: setupToken,
    });
    if (claimError) throw claimError;
    if (claimed !== true) return json({ error: "El alta del PIN ya está en curso. Esperá un momento y volvé a intentar." }, 409);

    const password = derivePlayerosAuthPassword(profile.auth_user_id, body.pin, pepper);
    const { error: updateError } = await admin.auth.admin.updateUserById(profile.auth_user_id, { password });
    if (updateError) {
      await releaseSetup(admin, profile.auth_user_id, setupToken);
      return json({ error: "No se pudo guardar el PIN. La contraseña actual sigue vigente." }, 400);
    }

    const { data: completed, error: completeError } = await admin
      .from("playeros_pin_access")
      .update({ configured: true, setup_token: null, setup_started_at: null, updated_at: new Date().toISOString() })
      .eq("auth_user_id", profile.auth_user_id)
      .eq("setup_token", setupToken)
      .eq("configured", false)
      .select("auth_user_id")
      .maybeSingle();

    if (completeError || !completed) {
      const { error: rollbackError } = await admin.auth.admin.updateUserById(profile.auth_user_id, { password: body.currentPassword });
      await releaseSetup(admin, profile.auth_user_id, setupToken);
      if (rollbackError) {
        return json({ error: "No se pudo finalizar el alta ni restaurar la contraseña anterior. Pedí a Administración que restablezca el acceso." }, 503);
      }
      return json({ error: "No se pudo finalizar el alta. La contraseña actual sigue vigente; volvé a intentar." }, 503);
    }

    const { data: sessionData, error: sessionError } = await auth.auth.signInWithPassword({
      email: userData.user.email,
      password,
    });
    if (sessionError || !sessionData.session || sessionData.user.id !== profile.auth_user_id) {
      return json({ error: "El PIN quedó configurado. Ingresá nuevamente con el PIN que acabás de elegir." }, 503);
    }

    await clearPlayerosPinAttempts(admin, attempt.accountKey, attempt.ipKey).catch(() => undefined);
    return json({
      session: {
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
      },
    });
  } catch {
    return json({ error: "No se pudo configurar el PIN. Revisá la configuración del sistema." }, 503);
  }
}

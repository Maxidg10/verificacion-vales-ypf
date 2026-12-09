import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";
import { isPilotCode } from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });
  const { id } = await context.params;

  const { data: profile, error: profileError } = await auth.admin
    .from("operarios")
    .select("codigo,activo,debe_cambiar_clave")
    .eq("auth_user_id", id)
    .maybeSingle();
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });
  if (!profile || !profile.activo) return NextResponse.json({ error: "No se puede restablecer la clave de un operario dado de baja." }, { status: 404 });

  if (isPilotCode(String(profile.codigo))) {
    const { error: pinTableError } = await auth.admin
      .from("playeros_pin_access")
      .select("auth_user_id")
      .eq("auth_user_id", id)
      .maybeSingle();
    if (pinTableError) return NextResponse.json({ error: "La migración de acceso PIN todavía no está aplicada." }, { status: 503 });
  }

  const { data: updatedProfile, error: flagError } = await auth.admin
    .from("operarios")
    .update({ debe_cambiar_clave: true })
    .eq("auth_user_id", id)
    .select("debe_cambiar_clave")
    .single();
  if (flagError) return NextResponse.json({ error: `No se pudo marcar el cambio de clave: ${flagError.message}` }, { status: 400 });
  if (!updatedProfile?.debe_cambiar_clave) {
    return NextResponse.json({ error: "No se pudo confirmar el cambio de clave pendiente para este operario." }, { status: 400 });
  }

  const temporaryPassword = `${randomBytes(24).toString("base64url")}!A7`;
  const { data: authUser, error: userError } = await auth.admin.auth.admin.getUserById(id);
  if (userError || !authUser.user) {
    await auth.admin.from("operarios").update({ debe_cambiar_clave: profile.debe_cambiar_clave }).eq("auth_user_id", id);
    return NextResponse.json({ error: userError?.message || "No se encontró el usuario de acceso." }, { status: 400 });
  }
  const { error: authError } = await auth.admin.auth.admin.updateUserById(id, {
    password: temporaryPassword,
    user_metadata: { ...authUser.user.user_metadata, must_change_password: true },
  });
  if (authError) {
    await auth.admin.from("operarios").update({ debe_cambiar_clave: profile.debe_cambiar_clave }).eq("auth_user_id", id);
    return NextResponse.json({ error: authError.message }, { status: 400 });
  }

  if (isPilotCode(String(profile.codigo))) {
    const { error: pinResetError } = await auth.admin
      .from("playeros_pin_access")
      .update({ configured: false, setup_token: null, setup_started_at: null, updated_at: new Date().toISOString() })
      .eq("auth_user_id", id);
    if (pinResetError) return NextResponse.json({ error: "La clave temporal se creó, pero no se pudo restablecer el PIN. Volvé a intentar la acción." }, { status: 503 });
  }

  return NextResponse.json({ temporaryPassword, debe_cambiar_clave: updatedProfile.debe_cambiar_clave });
}

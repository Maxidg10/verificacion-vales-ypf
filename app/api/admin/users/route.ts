import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";
import { isPilotCode } from "@/lib/playeros-pin";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 1000;

function temporaryPassword() {
  return `${randomBytes(24).toString("base64url")}!A7`;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  const { data: profiles, error: profileError } = await auth.admin
    .from("operarios")
    .select("auth_user_id,codigo,nombre,debe_cambiar_clave,activo")
    .order("codigo");
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });

  const pilotIds = (profiles || [])
    .filter((profile) => isPilotCode(String(profile.codigo)))
    .map((profile) => profile.auth_user_id);
  const pinConfiguredIds = new Set<string>();
  if (pilotIds.length) {
    const { data: pinAccess, error: pinError } = await auth.admin
      .from("playeros_pin_access")
      .select("auth_user_id,configured")
      .in("auth_user_id", pilotIds);
    if (!pinError) {
      for (const access of pinAccess || []) {
        if (access.configured) pinConfiguredIds.add(access.auth_user_id);
      }
    }
  }

  const authUsers = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await auth.admin.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    authUsers.push(...data.users);
    if (data.users.length < PAGE_SIZE) break;
  }
  const emails = new Map(authUsers.map((user) => [user.id, user.email || ""]));
  const users = (profiles || []).map((profile) => ({
    id: profile.auth_user_id,
    codigo: profile.codigo,
    nombre: profile.nombre,
    email: emails.get(profile.auth_user_id) || "",
    debe_cambiar_clave: profile.debe_cambiar_clave,
    pin_habilitado: isPilotCode(String(profile.codigo)),
    pin_configurado: pinConfiguredIds.has(profile.auth_user_id),
    activo: profile.activo,
  }));

  return NextResponse.json({ users });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  let body: { codigo?: string; nombre?: string; email?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }
  const codigo = body.codigo?.trim();
  const nombre = body.nombre?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!codigo || !nombre || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Completá número de operario, nombre y un email válido." }, { status: 400 });
  }

  const password = temporaryPassword();
  const { data: created, error: authError } = await auth.admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authError || !created.user) return NextResponse.json({ error: authError?.message || "No se pudo crear el usuario de acceso." }, { status: 400 });

  const { data: profile, error: profileError } = await auth.admin
    .from("operarios")
    .insert({
      auth_user_id: created.user.id,
      codigo,
      nombre,
      debe_cambiar_clave: true,
      activo: true,
    })
    .select("auth_user_id,codigo,nombre,debe_cambiar_clave,activo")
    .single();
  if (profileError) {
    await auth.admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({
    user: { id: profile.auth_user_id, codigo: profile.codigo, nombre: profile.nombre, email, debe_cambiar_clave: profile.debe_cambiar_clave, pin_habilitado: isPilotCode(String(profile.codigo)), pin_configurado: false, activo: profile.activo },
    temporaryPassword: password,
  }, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });
  const { id } = await context.params;
  let body: { codigo?: string; nombre?: string; email?: string; activo?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }

  const codigo = body.codigo?.trim();
  const nombre = body.nombre?.trim();
  const email = body.email?.trim().toLowerCase();
  if (body.codigo !== undefined && !codigo) return NextResponse.json({ error: "El número de operario no puede quedar vacío." }, { status: 400 });
  if (body.nombre !== undefined && !nombre) return NextResponse.json({ error: "El nombre no puede quedar vacío." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Ingresá un email válido." }, { status: 400 });

  if (email) {
    const { error } = await auth.admin.auth.admin.updateUserById(id, { email, email_confirm: true });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (codigo !== undefined) updates.codigo = codigo;
  if (nombre !== undefined) updates.nombre = nombre;
  if (body.activo !== undefined) updates.activo = body.activo;
  if (Object.keys(updates).length) {
    const { error } = await auth.admin.from("operarios").update(updates).eq("auth_user_id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });
  const { id } = await context.params;

  const { error } = await auth.admin.from("operarios").update({ activo: false }).eq("auth_user_id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

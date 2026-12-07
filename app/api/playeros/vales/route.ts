import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return NextResponse.json({ error: "Iniciá sesión para registrar el vale." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !secretKey) {
    return NextResponse.json({ error: "Falta configurar el acceso de servidor a Supabase." }, { status: 503 });
  }

  const verifier = createClient(url, publishableKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: userError } = await verifier.auth.getUser(accessToken);
  if (userError || !userData.user) return NextResponse.json({ error: "La sesión venció. Volvé a ingresar." }, { status: 401 });

  const playerClient = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: profile, error: profileError } = await playerClient.rpc("mi_operario");
  if (profileError || !profile || typeof profile.nombre !== "string") {
    return NextResponse.json({ error: "El acceso no corresponde a un playero autorizado." }, { status: 403 });
  }

  let body: { numero_vale?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }
  const numero = body.numero_vale?.trim().toUpperCase();
  if (!numero) return NextResponse.json({ error: "Ingresá un número de vale." }, { status: 400 });

  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await admin.rpc("registrar_vale_playero", {
    p_numero_vale: numero,
    p_playero: profile.nombre,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data?.exito) {
    return NextResponse.json({ error: data?.mensaje || "Este vale ya fue utilizado. Consultá nuevamente el estado." }, { status: 409 });
  }
  return NextResponse.json(data, { status: 201 });
}

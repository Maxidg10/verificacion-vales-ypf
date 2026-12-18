import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

const ADMIN_EMAIL = "maxudiaz14@gmail.com";

type AdminAuthResult =
  | { ok: true; user: User; admin: SupabaseClient; caller: SupabaseClient }
  | { ok: false; status: number; message: string };

export async function requireAdmin(request: NextRequest): Promise<AdminAuthResult> {
  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return { ok: false, status: 401, message: "Sesión requerida." };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !secretKey) {
    return { ok: false, status: 503, message: "Falta configurar Supabase para operaciones administrativas." };
  }

  const verifier = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data, error } = await verifier.auth.getUser(accessToken);
  if (error || !data.user) return { ok: false, status: 401, message: "La sesión venció. Volvé a iniciar sesión." };
  if (data.user.email?.toLowerCase() !== ADMIN_EMAIL) {
    return { ok: false, status: 403, message: "Acceso exclusivo para Administración YPF." };
  }

  // Reuse the authenticated user's JWT for the RPC so PostgreSQL evaluates
  // SECURITY INVOKER and the existing authenticated RLS policies apply.
  const caller = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const admin = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return { ok: true, user: data.user, admin, caller };
}

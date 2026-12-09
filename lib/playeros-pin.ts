import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export const PLAYEROS_PIN_ERROR = "El código o el PIN no son correctos, o el acceso no está habilitado.";

export function isPilotCode(code: string) {
  const pilotCodes = (process.env.PLAYEROS_PIN_PILOT_CODES || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return pilotCodes.includes(code.trim());
}

export function isFourDigitPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4}$/.test(pin);
}

export function getPlayerosPinPepper() {
  const pepper = process.env.PLAYEROS_PIN_PEPPER;
  if (!pepper || pepper.length < 32) {
    throw new Error("PLAYEROS_PIN_PEPPER debe configurarse como un secreto de al menos 32 caracteres.");
  }
  return pepper;
}

export function derivePlayerosAuthPassword(authUserId: string, pin: string, pepper: string) {
  const digest = createHmac("sha256", pepper)
    .update(`ypf-playeros-pin:v1:${authUserId}:${pin}`, "utf8")
    .digest("base64url");
  return `${digest}!A7`;
}

function deriveLimitKey(scope: "account" | "code" | "ip", value: string, pepper: string) {
  return createHmac("sha256", pepper)
    .update(`ypf-playeros-pin-limit:v1:${scope}:${value}`, "utf8")
    .digest("hex");
}

export function getPinLimitKeys(accountIdOrCode: string, clientIp: string, pepper: string, isKnownAccount: boolean) {
  const accountKey = deriveLimitKey(isKnownAccount ? "account" : "code", accountIdOrCode, pepper);
  const ipKey = deriveLimitKey("ip", clientIp, pepper);
  return { accountKey, ipKey };
}

export function getPlayerosClientIp(request: NextRequest) {
  const netlifyIp = request.headers.get("x-nf-client-connection-ip")?.trim();
  if (netlifyIp) return netlifyIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const lastAddress = forwarded.split(",").map((value) => value.trim()).filter(Boolean).at(-1);
    if (lastAddress) return lastAddress;
  }

  return "unknown";
}

export function createPlayerosPinClients(): { admin: SupabaseClient; auth: SupabaseClient } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !secretKey) {
    throw new Error("Falta configurar el acceso de servidor a Supabase.");
  }

  const authOptions = { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false };
  return {
    admin: createClient(url, secretKey, { auth: authOptions }),
    auth: createClient(url, publishableKey, { auth: authOptions }),
  };
}

export async function reservePlayerosPinAttempt(
  admin: SupabaseClient,
  accountIdOrCode: string,
  clientIp: string,
  pepper: string,
  isKnownAccount: boolean,
) {
  const { accountKey, ipKey } = getPinLimitKeys(accountIdOrCode, clientIp, pepper, isKnownAccount);
  const { data, error } = await admin.rpc("reserve_playeros_pin_attempt", {
    p_account_key: accountKey,
    p_ip_key: ipKey,
  });
  if (error) throw error;
  return { allowed: data === true, accountKey, ipKey };
}

export async function clearPlayerosPinAttempts(admin: SupabaseClient, accountKey: string, ipKey: string) {
  const { error } = await admin.rpc("clear_playeros_pin_attempts", {
    p_account_key: accountKey,
    p_ip_key: ipKey,
  });
  if (error) throw error;
}

"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import * as XLSX from "xlsx";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Role = "bases" | "playeros" | "admin";
type Confirmation = { kind: "success" | "error"; title: string; message: string; detail: string; buttonLabel?: string };
type Vale = {
  numero_vale?: string | number;
  tipo_combustible?: string;
  litros_autorizados?: number | null;
  patente?: string;
  vehiculo?: string;
  conductor?: string;
  tanque_lleno?: boolean;
  estado?: string;
  playero?: string;
  fecha_emision?: string;
  fecha_carga?: string;
};
type Operario = { nombre: string; debe_cambiar_clave?: boolean };
type PlayerProfile = { codigo: string; nombre: string; pinMode?: "password" | "setup" | "pin" };
type PlayerPinMode = "password" | "setup" | "pin" | "loading" | "error";
type Screen = "resumen" | "vales" | "usuarios" | "clave";
type ManagedUser = { id: string; codigo: string; nombre: string; email: string; debe_cambiar_clave: boolean; pin_habilitado: boolean; pin_configurado: boolean; activo: boolean };
type ExportPeriod = "today" | "week" | "all";

const profileInfo: Record<Role, { title: string; description: string; initials: string; icon: "building" | "fuel" | "admin" }> = {
  bases: { title: "Bases y Soluciones", description: "Emisión y seguimiento de vales", initials: "BS", icon: "building" },
  playeros: { title: "Playeros", description: "Consulta y validación de vales", initials: "PL", icon: "fuel" },
  admin: { title: "Administración YPF", description: "Gestión, seguimiento y control de vales", initials: "AD", icon: "admin" },
};

const adminEmail = "maxudiaz14@gmail.com";
const basesEmail = "maxudiaz14+basesysoluciones@gmail.com";
const PLAYER_PROFILE_PIN_CACHE_MS = 60_000;

function displayDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

function buenosAiresDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function isTankFull(vale?: Vale | null) {
  return vale?.tanque_lleno === true || vale?.litros_autorizados == null;
}

function litersLabel(vale?: Vale | null) {
  if (!vale) return "—";
  if (isTankFull(vale)) return "Tanque lleno";
  return vale.litros_autorizados ? `${vale.litros_autorizados} L` : "—";
}

function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const detail = error as { message?: unknown; details?: unknown; hint?: unknown };
    return [detail.message, detail.details, detail.hint].filter(Boolean).map(String).join(" · ");
  }
  return "Ocurrió un error inesperado. Intentá nuevamente.";
}

function Icon({ name }: { name: "home" | "ticket" | "users" | "logout" | "search" | "fuel" | "clock" | "check" | "arrow" | "building" | "admin" | "download" | "lock" }) {
  const paths: Record<typeof name, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-7h6v7"/></>,
    ticket: <><path d="M4 5h16v4a3 3 0 0 0 0 6v4H4v-4a3 3 0 0 0 0-6z"/><path d="M9 9h6M9 15h6"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    fuel: <><path d="M5 21V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v17M3 21h15M7 6h7v5H7zM16 8h2l3 3v6a2 2 0 0 1-4 0v-4"/></>,
    building: <><path d="M3 21h18M5 21V5l7-3 7 3v16"/><path d="M9 8h1M14 8h1M9 12h1M14 12h1M10 21v-5h4v5"/></>,
    admin: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function Home() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [role, setRole] = useState<Role | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [screen, setScreen] = useState<Screen>("resumen");
  const [previousScreen, setPreviousScreen] = useState<Screen | null>(null);
  const [operario, setOperario] = useState<Operario | null>(null);
  const [playerProfiles, setPlayerProfiles] = useState<PlayerProfile[]>([]);
  const [playerProfilesLoading, setPlayerProfilesLoading] = useState(false);
  const [playerProfilesError, setPlayerProfilesError] = useState("");
  const playerProfilesRequest = useRef<Promise<void> | null>(null);
  const playerProfilesLoaded = useRef(false);
  const playerProfilesLoadedAt = useRef(0);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [playerPinMode, setPlayerPinMode] = useState<PlayerPinMode>("password");
  const [pin, setPin] = useState("");
  const [repeatPin, setRepeatPin] = useState("");
  const [showPinChange, setShowPinChange] = useState(false);
  const [pinChangeForm, setPinChangeForm] = useState({ currentPin: "", newPin: "", repeatPin: "" });
  const [pinChangeBusy, setPinChangeBusy] = useState(false);
  const [pinChangeNotice, setPinChangeNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [vales, setVales] = useState<Vale[]>([]);
  const [adminAutoRefresh, setAdminAutoRefresh] = useState(true);
  const adminRequestInFlight = useRef<Promise<void> | null>(null);
  const [query, setQuery] = useState("");
  const [selectedVale, setSelectedVale] = useState<Vale | null>(null);
  const [pendingVale, setPendingVale] = useState<Vale | null>(null);
  const [valeNumber, setValeNumber] = useState("");
  const [resultVale, setResultVale] = useState<Vale | null>(null);
  const [alreadyUsed, setAlreadyUsed] = useState(false);
  const [credentials, setCredentials] = useState({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });

  function navigateTo(nextScreen: Screen) {
    if (nextScreen !== screen) setPreviousScreen(screen);
    setScreen(nextScreen);
    setNotice(null);
  }

  function goBack() {
    if (role === "playeros" && resultVale) {
      setResultVale(null);
      setPendingVale(null);
      setValeNumber("");
      setNotice(null);
      return;
    }
    setScreen(previousScreen || "resumen");
    setPreviousScreen(null);
    setNotice(null);
  }

  const loadBases = useCallback(async () => {
    const { data, error } = await supabase.rpc("bases_listar_vales");
    if (error) throw error;
    setVales((data || []) as Vale[]);
  }, [supabase]);

  const loadAdmin = useCallback(async () => {
    if (adminRequestInFlight.current) return adminRequestInFlight.current;
    const request = (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("La sesi?n de Administraci?n venci?. Volv? a iniciar sesi?n.");
      const response = await fetch("/api/admin/vales", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as { vales?: Vale[]; error?: string };
      if (!response.ok) {
        const message = response.status === 401
          ? "La sesi?n de Administraci?n venci?. Volv? a iniciar sesi?n."
          : response.status === 403
            ? "Esta cuenta no tiene acceso al historial administrativo."
            : result.error || "No se pudo cargar el historial de vales.";
        throw new Error(message);
      }
      setVales((result.vales || []) as Vale[]);
    })().finally(() => { adminRequestInFlight.current = null; });
    adminRequestInFlight.current = request;
    return request;
  }, [supabase]);

  const loadPlayerProfiles = useCallback(() => {
    if (playerProfilesLoaded.current) return Promise.resolve();
    if (playerProfilesRequest.current) return playerProfilesRequest.current;

    setPlayerProfilesLoading(true);
    setPlayerProfilesError("");
    const request = fetch("/api/playeros/perfiles", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "No se pudo cargar la lista de playeros.");
        setPlayerProfiles((result.perfiles || []) as PlayerProfile[]);
        playerProfilesLoaded.current = true;
        playerProfilesLoadedAt.current = Date.now();
      })
      .catch((error) => {
        setPlayerProfilesError(errorMessage(error));
        throw error;
      })
      .finally(() => {
        setPlayerProfilesLoading(false);
        playerProfilesRequest.current = null;
      });

    playerProfilesRequest.current = request;
    return request;
  }, []);

  const enterRole = useCallback(async (nextRole: Role) => {
    setRole(nextRole);
    setAuthenticated(true);
    setScreen("resumen");
    setPreviousScreen(null);
    setNotice(null);
    if (nextRole === "admin") setAdminAutoRefresh(true);
    setQuery("");
    try {
      if (nextRole === "bases") await loadBases();
      if (nextRole === "admin") await loadAdmin();
    } catch (error) {
      if (nextRole === "admin") setAdminAutoRefresh(false);
      setNotice({ type: "error", text: `No se pudieron cargar los datos: ${errorMessage(error)}` });
    }
  }, [loadAdmin, loadBases]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (!session?.user.email) {
        void loadPlayerProfiles().catch(() => undefined);
        return;
      }
      try {
        if (session.user.email.toLowerCase() === basesEmail) {
          await enterRole("bases");
        } else if (session.user.email.toLowerCase() === adminEmail) {
          await enterRole("admin");
        } else {
          const { data, error } = await supabase.rpc("mi_operario");
          if (error) throw error;
          const pinStatusResponse = await fetch("/api/playeros/pin/status", {
            headers: { Authorization: `Bearer ${session.access_token}` },
            cache: "no-store",
          });
          const pinStatus = await pinStatusResponse.json();
          if (!pinStatusResponse.ok) throw new Error(pinStatus.error || "No se pudo verificar el acceso de playero.");
          const pinMode = pinStatus.mode as PlayerPinMode;
          setPlayerPinMode(pinMode);
          if (pinMode === "setup") {
            await supabase.auth.signOut();
            if (active) {
              setSelectedPlayer(null);
              setAuthenticated(false);
              setRole(null);
              void loadPlayerProfiles().catch(() => undefined);
            }
            return;
          }
          setOperario(data as Operario);
          setNeedsPassword(pinMode === "password" && Boolean((data as Operario).debe_cambiar_clave || session.user.user_metadata?.must_change_password));
          await enterRole("playeros");
        }
      } catch {
        await supabase.auth.signOut();
        if (active) {
          setAuthenticated(false);
          setRole(null);
          void loadPlayerProfiles().catch(() => undefined);
        }
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, [enterRole, loadPlayerProfiles, supabase]);

  useEffect(() => {
    if (role !== "playeros" || authenticated) return;
    void loadPlayerProfiles().catch(() => undefined);
  }, [authenticated, loadPlayerProfiles, role]);

  useEffect(() => {
    if (role !== "admin" || !authenticated || !adminAutoRefresh) return;
    const refreshIfVisible = () => {
      if (document.visibilityState !== "visible") return;
      void loadAdmin().catch((error) => {
        setAdminAutoRefresh(false);
        setNotice({ type: "error", text: `Se paus? la actualizaci?n autom?tica: ${errorMessage(error)}. Us? ?Actualizar? para reintentar.` });
      });
    };
    const timer = window.setInterval(refreshIfVisible, 30000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [adminAutoRefresh, authenticated, loadAdmin, role]);

  async function selectPlayer(profile: PlayerProfile) {
    setSelectedPlayer(profile);
    setPin("");
    setRepeatPin("");
    setCredentials((current) => ({ ...current, code: profile.codigo, password: "" }));
    setNotice(null);
    const pinStatusIsFresh = profile.pinMode && Date.now() - playerProfilesLoadedAt.current < PLAYER_PROFILE_PIN_CACHE_MS;
    if (pinStatusIsFresh) {
      setPlayerPinMode(profile.pinMode!);
      return;
    }

    setPlayerPinMode("loading");
    try {
      const response = await fetch(`/api/playeros/pin/status?codigo=${encodeURIComponent(profile.codigo)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo verificar el acceso de playero.");
      if (!["password", "setup", "pin"].includes(result.mode)) throw new Error("El modo de acceso no es válido.");
      setPlayerPinMode(result.mode as PlayerPinMode);
    } catch (error) {
      setPlayerPinMode("error");
      setNotice({ type: "error", text: errorMessage(error) });
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (role === "bases") {
        if (credentials.username.trim().toLowerCase() !== "basesysoluciones") {
          throw new Error("El usuario ingresado no es correcto.");
        }
        const { error } = await supabase.auth.signInWithPassword({ email: basesEmail, password: credentials.password });
        if (error) throw error;
        await enterRole("bases");
      } else if (role === "playeros") {
        const codigo = selectedPlayer?.codigo || credentials.code.trim();
        if (playerPinMode === "loading" || playerPinMode === "error") {
          throw new Error("No se pudo verificar el modo de acceso. Volvé a elegir el perfil.");
        }

        if (playerPinMode === "setup" || playerPinMode === "pin") {
          if (playerPinMode === "setup" && (!/^\d{4}$/.test(pin) || pin !== repeatPin)) {
            throw new Error(pin !== repeatPin ? "Los PIN no coinciden." : "El PIN debe tener exactamente 4 números.");
          }
          if (playerPinMode === "pin" && !/^\d{4}$/.test(pin)) {
            throw new Error("El PIN debe tener exactamente 4 números.");
          }

          const endpoint = playerPinMode === "setup" ? "/api/playeros/pin/enroll" : "/api/playeros/pin/login";
          const payload = playerPinMode === "setup"
            ? { codigo, currentPassword: credentials.password, pin, repeatPin }
            : { codigo, pin };
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "No se pudo iniciar sesión.");
          const { error: sessionError } = await supabase.auth.setSession(result.session);
          if (sessionError) throw sessionError;
        } else {
          const { data: email, error: lookupError } = await supabase.rpc("correo_login_operario", { p_codigo: codigo });
          if (lookupError) throw lookupError;
          if (!email) throw new Error("El código de playero no está autorizado.");
          const { error } = await supabase.auth.signInWithPassword({ email, password: credentials.password });
          if (error) throw error;
        }

        const { data, error: profileError } = await supabase.rpc("mi_operario");
        if (profileError) throw profileError;
        setOperario(data as Operario);
        setNeedsPassword(playerPinMode === "password" && Boolean((data as Operario).debe_cambiar_clave || (await supabase.auth.getUser()).data.user?.user_metadata?.must_change_password));
        if (playerPinMode === "setup" || playerPinMode === "pin") setPlayerPinMode("pin");
        await enterRole("playeros");
      } else if (role === "admin") {
        const { error } = await supabase.auth.signInWithPassword({ email: adminEmail, password: credentials.password });
        if (error) throw error;
        await enterRole("admin");
      }
      setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });
      setPin("");
      setRepeatPin("");
    } catch (error) {
      setNotice({ type: "error", text: errorMessage(error) });
      if (role) {
        await supabase.auth.signOut();
        setAuthenticated(false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (credentials.newPassword.length < 8) {
      setNotice({ type: "error", text: "La contraseña debe tener al menos 8 caracteres." });
      return;
    }
    if (credentials.newPassword !== credentials.repeatPassword) {
      setNotice({ type: "error", text: "Las contraseñas no coinciden." });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: credentials.newPassword, data: { must_change_password: false } });
      if (error) throw error;
      const { error: resetFlagError } = await supabase.rpc("operario_marcar_clave_actualizada");
      if (resetFlagError) throw resetFlagError;
      const { data, error: profileError } = await supabase.rpc("mi_operario");
      if (profileError) throw profileError;
      if ((data as Operario).debe_cambiar_clave) throw new Error("No se pudo confirmar el cambio de contraseña.");
      setOperario(data as Operario);
      setNeedsPassword(false);
      setNotice({ type: "success", text: "Contraseña actualizada. Ya podés continuar." });
      setCredentials((current) => ({ ...current, newPassword: "", repeatPassword: "" }));
    } catch (error) {
      setNotice({ type: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function handlePinChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPinChangeNotice(null);
    if (![pinChangeForm.currentPin, pinChangeForm.newPin, pinChangeForm.repeatPin].every((value) => /^\d{4}$/.test(value))) {
      setPinChangeNotice({ type: "error", text: "Cada PIN debe tener exactamente 4 números." });
      return;
    }
    if (pinChangeForm.newPin !== pinChangeForm.repeatPin) {
      setPinChangeNotice({ type: "error", text: "Los PIN nuevos no coinciden." });
      return;
    }
    setPinChangeBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("La sesión venció. Volvé a ingresar.");
      const response = await fetch("/api/playeros/pin/change", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify(pinChangeForm),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo cambiar el PIN.");
      const { error: sessionError } = await supabase.auth.setSession(result.session);
      if (sessionError) throw sessionError;
      setShowPinChange(false);
      setPinChangeForm({ currentPin: "", newPin: "", repeatPin: "" });
      setNotice({ type: "success", text: "PIN actualizado correctamente." });
    } catch (error) {
      setPinChangeNotice({ type: "error", text: errorMessage(error) });
    } finally {
      setPinChangeBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setRole(null);
    setAuthenticated(false);
    setSelectedPlayer(null);
    setPlayerPinMode("password");
    setPin("");
    setRepeatPin("");
    setShowPinChange(false);
    setPinChangeForm({ currentPin: "", newPin: "", repeatPin: "" });
    setPinChangeNotice(null);
    setScreen("resumen");
    setPreviousScreen(null);
    setOperario(null);
    setNeedsPassword(false);
    setVales([]);
    setResultVale(null);
    setPendingVale(null);
    setSelectedVale(null);
    setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });
    setNotice(null);
  }

  async function refreshVales() {
    try {
      if (role === "bases") await loadBases();
      if (role === "admin") {
        await loadAdmin();
        setAdminAutoRefresh(true);
      }
    } catch (error) {
      if (role === "admin") setAdminAutoRefresh(false);
      setNotice({ type: "error", text: `No se pudo actualizar la lista: ${errorMessage(error)}` });
    }
  }

  async function createVale(event: FormEvent<HTMLFormElement>): Promise<boolean> {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newVale = {
      numero_vale: String(form.get("numero") || "").trim().toUpperCase(),
      tipo_combustible: String(form.get("combustible") || ""),
      litros_autorizados: form.get("tanque_lleno") === "on" ? null : Number(form.get("litros")),
      patente: String(form.get("patente") || "").trim().toUpperCase(),
      vehiculo: String(form.get("vehiculo") || "").trim(),
      conductor: String(form.get("conductor") || "").trim(),
      tanque_lleno: form.get("tanque_lleno") === "on",
      estado: "disponible",
      fecha_emision: new Date().toISOString(),
    };
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase.from("vales").insert([newVale]);
      let savedWithoutTankColumn = false;
      if (error && !newVale.tanque_lleno && /tanque_lleno/i.test(error.message || "")) {
        const { tanque_lleno: _unusedTankFlag, ...legacyVale } = newVale;
        const retry = await supabase.from("vales").insert([legacyVale]);
        if (retry.error) throw retry.error;
        savedWithoutTankColumn = true;
      } else if (error) {
        throw error;
      }
      formElement.reset();
      setNotice(savedWithoutTankColumn
        ? { type: "info", text: `Vale ${newVale.numero_vale} registrado. Aplicá la migración de Supabase para guardar la opción “Tanque lleno”.` }
        : { type: "success", text: `Vale ${newVale.numero_vale} registrado correctamente.` });
      setConfirmation({
        kind: "success",
        title: "Vale registrado correctamente",
        message: "El nuevo vale ya está disponible para su consulta y carga.",
        detail: `Vale #${newVale.numero_vale} · ${newVale.tipo_combustible} · ${newVale.tanque_lleno ? "Tanque lleno" : `${newVale.litros_autorizados} litros`}`,
      });
      try {
        await loadBases();
      } catch (refreshError) {
        setNotice({ type: "info", text: `El vale se registró, pero no se pudo actualizar el listado: ${errorMessage(refreshError)}` });
      }
      return true;
    } catch (error) {
      const rawMessage = errorMessage(error);
      const message = error && typeof error === "object" && "code" in error && error.code === "23505"
        ? "Ese número de vale ya existe."
        : /tanque_lleno|litros_autorizados.*null|not-null constraint/i.test(rawMessage)
          ? "Actualizá el esquema de Supabase ejecutando la migración de tanque lleno antes de registrar vales."
          : rawMessage;
      setNotice({ type: "error", text: message });
      setConfirmation({
        kind: "error",
        title: "No se pudo registrar el vale",
        message,
        detail: rawMessage || "Supabase no devolvió el detalle del error.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function consultVale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setResultVale(null);
    setPendingVale(null);
    try {
      const { data, error } = await supabase.rpc("consultar_vale", { p_numero_vale: valeNumber.trim().toUpperCase() });
      if (error) throw error;
      const result = data as (Vale & { utilizado?: boolean; existe?: boolean; no_encontrado?: boolean }) | null;
      const returnedNumber = result?.numero_vale;
      if (!result || result.existe === false || result.no_encontrado === true || returnedNumber == null || String(returnedNumber).trim() === "") {
        const requestedNumber = valeNumber.trim().toUpperCase();
        if (!requestedNumber) throw new Error("Ingresá el número del vale.");
        setResultVale({ numero_vale: requestedNumber, estado: "disponible" });
        setPendingVale({ numero_vale: requestedNumber, estado: "disponible" });
        setAlreadyUsed(false);
        return;
      }
      setResultVale({ numero_vale: returnedNumber, estado: result.utilizado ? "utilizado" : "disponible" });
      setAlreadyUsed(Boolean(result.utilizado));
      setPendingVale(result.utilizado ? null : { numero_vale: returnedNumber, estado: "disponible" });
    } catch (error) {
      setNotice({ type: "error", text: `No se pudo consultar el vale: ${errorMessage(error)}` });
    } finally {
      setBusy(false);
    }
  }

  async function loadVale() {
    if (!pendingVale || !operario) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/playeros/vales", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token || ""}` },
        body: JSON.stringify({ numero_vale: pendingVale.numero_vale }),
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || "No se pudo registrar el vale.");
      setResultVale(null);
      setAlreadyUsed(true);
      setConfirmation({
        kind: "success",
        title: "Vale cargado correctamente",
        message: `El vale #${saved.numero_vale} se registró como utilizado.`,
        detail: `Playero: ${saved.playero} · ${displayDate(saved.fecha_carga)}`,
        buttonLabel: "Volver",
      });
      setNotice(null);
      setPendingVale(null);
    } catch (error) {
      setResultVale(null);
      setPendingVale(null);
      setNotice({ type: "error", text: `No se pudo cargar el vale: ${errorMessage(error)}` });
    } finally {
      setBusy(false);
    }
  }

  const filteredVales = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return vales;
    return vales.filter((vale) => [vale.numero_vale, vale.playero]
      .some((value) => String(value || "").toLowerCase().includes(needle)));
  }, [query, vales]);

  if (!role) {
    return (
      <main className="login-page">
        <section className="login-card">
          <Brand />
          {!role ? (
            <>
              <div className="welcome-copy"><span className="eyebrow">PORTAL INTERNO</span><h1>Control de vales</h1><p>Seleccioná tu perfil para continuar.</p></div>
              <div className="profile-list">
                {(["playeros", "admin"] as Role[]).map((item) => (
                  <button className="profile-option" key={item} onClick={() => { setRole(item); setSelectedPlayer(null); setNotice(null); }}>
                    <span className={`profile-icon ${item}`}><Icon name={profileInfo[item].icon} /></span>
                    <span className="profile-copy"><strong>{profileInfo[item].title}</strong><small>{profileInfo[item].description}</small></span>
                    <Icon name="arrow" />
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <p className="login-footnote">YPF · San Cristóbal <span>•</span> Gestión de vales</p>
        </section>
      </main>
    );
  }

  if (role === "playeros" && !authenticated && !selectedPlayer) {
    return <PlayerProfilePicker profiles={playerProfiles} loading={playerProfilesLoading} error={playerProfilesError} onSelect={(profile) => { void selectPlayer(profile); }} onBack={() => { setRole(null); setPlayerPinMode("password"); setNotice(null); }} />;
  }

  if (role && !authenticated) {
    return <LoginCard role={role} selectedPlayer={selectedPlayer} playerPinMode={playerPinMode} pin={pin} setPin={setPin} repeatPin={repeatPin} setRepeatPin={setRepeatPin} credentials={credentials} setCredentials={setCredentials} notice={notice} busy={busy} onSubmit={handleLogin} onBack={() => {
      if (role === "playeros") {
        setSelectedPlayer(null);
        setPlayerPinMode("password");
        setPin("");
        setRepeatPin("");
        setCredentials((current) => ({ ...current, code: "", password: "" }));
      } else {
        setRole(null);
        setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });
      }
      setNotice(null);
    }} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand compact />
        <div className="sidebar-label">ESPACIO DE TRABAJO</div>
        <nav className={`side-nav ${role === "admin" ? "side-nav-admin" : ""}`} aria-label="Navegación principal">
          <button className={screen === "resumen" ? "active" : ""} onClick={() => navigateTo("resumen")}><Icon name="home" />Resumen</button>
          {(role === "bases" || role === "admin") && <button className={screen === "vales" ? "active" : ""} onClick={() => navigateTo("vales")}><Icon name="ticket" />{role === "admin" ? "Historial" : "Vales registrados"}</button>}
          {role === "admin" && <button className={screen === "usuarios" ? "active" : ""} onClick={() => navigateTo("usuarios")}><Icon name="users"/>Usuarios</button>}
          {role === "admin" && <button className={screen === "clave" ? "active" : ""} onClick={() => navigateTo("clave")}><Icon name="lock"/>Contraseña</button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="help-dot" /><div><strong>Sistema operativo</strong><small>Conectado a Supabase</small></div></div>
          <button className="sidebar-logout" onClick={signOut}><Icon name="logout" />Cerrar sesión</button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">{(previousScreen || screen !== "resumen" || (role === "playeros" && resultVale)) && <button className="mobile-back" onClick={goBack} aria-label="Volver a la pestaña anterior"><span aria-hidden="true">←</span><span>Volver</span></button>}<div className="breadcrumb"><span>YPF San Cristóbal</span><b>/</b><strong>{profileInfo[role].title}</strong></div></div>
          <div className="topbar-right"><span className="live-status"><i />En línea</span><div className="user-chip"><span>{profileInfo[role].initials}</span><div><strong>{role === "playeros" ? operario?.nombre : profileInfo[role].title}</strong><small>{role === "playeros" ? "Playero" : "Acceso autorizado"}</small></div></div>{role === "playeros" && playerPinMode === "pin" && <button className="change-pin-button" onClick={() => { setPinChangeNotice(null); setShowPinChange(true); }}>Cambiar PIN</button>}<button className="mobile-logout" onClick={signOut} aria-label="Cerrar sesión" title="Cerrar sesión"><Icon name="logout" /></button></div>
        </header>

        <main className="main-content">
          <div className="page-heading"><div><span className="eyebrow">{role === "admin" ? "CENTRO DE CONTROL" : "GESTIÓN OPERATIVA"}</span><h1>{screen === "usuarios" ? "Usuarios" : screen === "clave" ? "Cambiar contraseña" : screen === "vales" ? (role === "admin" ? "Historial de vales" : "Vales registrados") : `Hola${role === "playeros" && operario ? `, ${operario.nombre}` : ""}`}</h1><p>{screen === "usuarios" ? "Administrá las cuentas y accesos de los operarios." : screen === "clave" ? "Actualizá la contraseña de acceso a Administración YPF." : screen === "vales" ? "Consultá, filtrá y revisá el detalle de los vales." : "Todo lo que necesitás para gestionar las cargas, en un solo lugar."}</p></div>
            {(role === "bases" || (role === "admin" && screen !== "usuarios" && screen !== "clave")) && <button className="button button-quiet refresh-button" onClick={() => void refreshVales()} disabled={busy}><span className={busy ? "spin" : ""}>↻</span>Actualizar</button>}
          </div>

          {notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>{notice.text}<button aria-label="Cerrar mensaje" onClick={() => setNotice(null)}>×</button></div>}

          {role === "playeros" && needsPassword ? null : role === "bases" ? (
            screen === "resumen" ? <BasesDashboard vales={vales} busy={busy} onCreate={createVale} onOpenList={() => navigateTo("vales")} /> : <ValeList vales={filteredVales} query={query} setQuery={setQuery} onSelect={setSelectedVale} emptyText="Todavía no hay vales registrados." />
          ) : role === "admin" ? (
            screen === "usuarios" ? <AdminUsers /> : screen === "clave" ? <AdminPasswordChange /> : screen === "resumen" ? <AdminDashboard vales={vales} onOpenList={() => navigateTo("vales")} /> : <AdminValeList vales={filteredVales} exportVales={vales} query={query} setQuery={setQuery} onExport={(period) => downloadLoadedValesExcel(vales, period)} />
          ) : (
            <PlayerDashboard valeNumber={valeNumber} setValeNumber={setValeNumber} busy={busy} onSubmit={consultVale} result={resultVale} alreadyUsed={alreadyUsed} canLoad={Boolean(pendingVale) && !alreadyUsed} onLoad={() => void loadVale()} onReset={() => { setResultVale(null); setPendingVale(null); setValeNumber(""); setNotice(null); }} />
          )}
        </main>
        <footer className="page-footer"><span>Control de Vales</span><span>YPF San Cristóbal <b>·</b> Sistema interno</span></footer>
      </div>
      {selectedVale && <ValeDetail vale={selectedVale} onClose={() => setSelectedVale(null)} />}
      {confirmation && <ConfirmationModal confirmation={confirmation} onClose={() => setConfirmation(null)} />}
      {showPinChange && <PinChangeDialog form={pinChangeForm} setForm={setPinChangeForm} notice={pinChangeNotice} busy={pinChangeBusy} onSubmit={handlePinChange} onClose={() => { setShowPinChange(false); setPinChangeForm({ currentPin: "", newPin: "", repeatPin: "" }); setPinChangeNotice(null); }} />}
      {role === "playeros" && authenticated && needsPassword && <div className="overlay password-overlay"><section className="detail-modal user-form-modal password-change-modal" role="dialog" aria-modal="true" aria-labelledby="password-change-title"><div className="modal-heading"><div><span className="eyebrow">CAMBIO DE CONTRASEÑA OBLIGATORIO</span><h2 id="password-change-title">Creá tu contraseña personal</h2></div></div><p className="load-confirm-copy">Ingresaste con una clave temporal. Elegí una contraseña propia para continuar usando el sistema.</p><form className="user-form" onSubmit={handlePasswordChange}><Field label="Nueva contraseña"><input type="password" minLength={8} autoComplete="new-password" value={credentials.newPassword} onChange={(e) => setCredentials((current) => ({ ...current, newPassword: e.target.value }))} required /></Field><Field label="Repetir contraseña"><input type="password" minLength={8} autoComplete="new-password" value={credentials.repeatPassword} onChange={(e) => setCredentials((current) => ({ ...current, repeatPassword: e.target.value }))} required /></Field>{notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>{notice.text}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={signOut}>Cerrar sesión</button><button className="button button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</button></div></form></section></div>}
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? "compact" : ""}`}><Image src="/ypf_logo.jpg" alt="YPF" width={44} height={44} className="brand-mark" priority /><div><strong>Control de vales</strong><small>San Cristóbal</small></div></div>;
}

function AdminPasswordChange() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (newPassword.length < 8) {
      setNotice({ type: "error", text: "La nueva contraseña debe tener al menos 8 caracteres." });
      return;
    }
    if (newPassword !== repeatPassword) {
      setNotice({ type: "error", text: "Las nuevas contraseñas no coinciden." });
      return;
    }
    if (newPassword === currentPassword) {
      setNotice({ type: "error", text: "La nueva contraseña debe ser distinta de la actual." });
      return;
    }

    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: adminEmail, password: currentPassword });
      if (verifyError) throw new Error("La contraseña actual no es correcta.");
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      setNotice({ type: "success", text: "La contraseña de Administración YPF se actualizó correctamente." });
    } catch (error) {
      setNotice({ type: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return <section className="content-card password-card"><div className="card-heading"><span className="heading-icon blue"><Icon name="lock" /></span><div><h2>Cambiar contraseña</h2><p>Confirmá tu contraseña actual y elegí una nueva.</p></div></div><form className="password-form" onSubmit={submit}>
    <Field label="Contraseña actual"><input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></Field>
    <Field label="Nueva contraseña"><input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></Field>
    <Field label="Repetir nueva contraseña"><input type="password" autoComplete="new-password" minLength={8} value={repeatPassword} onChange={(event) => setRepeatPassword(event.target.value)} required /></Field>
    {notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : "!"}</span>{notice.text}</div>}
    <button className="button button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</button>
  </form></section>;
}

function AdminUsers() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ codigo: "", nombre: "", email: "" });
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [removeTarget, setRemoveTarget] = useState<ManagedUser | null>(null);
  const [temporaryCredential, setTemporaryCredential] = useState<{ user: ManagedUser; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const api = useCallback(async (path: string, method = "GET", body?: unknown) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("La sesión de administración venció. Volvé a ingresar.");
    const response = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${session.access_token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "No se pudo completar la operación.");
    return result;
  }, [supabase]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api("/api/admin/users");
      setUsers(result.users as ManagedUser[]);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  function openCreate() {
    setEditing(null);
    setForm({ codigo: "", nombre: "", email: "" });
    setError("");
    setFormOpen(true);
  }

  function openEdit(user: ManagedUser) {
    setEditing(user);
    setForm({ codigo: user.codigo, nombre: user.nombre, email: user.email });
    setError("");
    setFormOpen(true);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (editing) {
        await api(`/api/admin/users/${editing.id}`, "PATCH", form);
        setSuccess(`Se actualizaron los datos de ${form.nombre}.`);
      } else {
        const result = await api("/api/admin/users", "POST", form);
        setTemporaryCredential({ user: result.user as ManagedUser, password: result.temporaryPassword as string });
        setSuccess(`Se creó el acceso de ${form.nombre}.`);
      }
      setFormOpen(false);
      await loadUsers();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword() {
    if (!resetTarget) return;
    setSaving(true);
    setError("");
    try {
      const result = await api(`/api/admin/users/${resetTarget.id}/reset-password`, "POST");
      setTemporaryCredential({ user: resetTarget, password: result.temporaryPassword as string });
      setSuccess(`Clave restablecida para ${resetTarget.nombre}.`);
      setResetTarget(null);
      await loadUsers();
    } catch (resetError) {
      setError(errorMessage(resetError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: ManagedUser) {
    setSaving(true);
    setError("");
    try {
      if (user.activo) {
        await api(`/api/admin/users/${user.id}`, "DELETE");
        setSuccess(`Se dio de baja a ${user.nombre}.`);
      } else {
        await api(`/api/admin/users/${user.id}`, "PATCH", { activo: true });
        setSuccess(`Se reactivó a ${user.nombre}.`);
      }
      setRemoveTarget(null);
      await loadUsers();
    } catch (toggleError) {
      setError(errorMessage(toggleError));
    } finally {
      setSaving(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((user) => [user.codigo, user.nombre, user.email].some((value) => value.toLowerCase().includes(needle)));
  }, [query, users]);
  const activeCount = users.filter((user) => user.activo).length;
  const pinEnabled = users.some((user) => user.pin_habilitado);
  const resetCount = users.filter((user) => user.activo && (user.pin_habilitado ? !user.pin_configurado : user.debe_cambiar_clave)).length;

  return <div className="users-workspace">
    <div className="users-summary"><article><span>Operarios registrados</span><strong>{users.length}</strong></article><article><span>Accesos activos</span><strong>{activeCount}</strong></article><article><span>{pinEnabled ? "PIN pendiente" : "Cambio de clave pendiente"}</span><strong>{resetCount}</strong></article></div>
    <section className="content-card users-card">
      <div className="section-heading users-toolbar"><div><h2>Directorio de operarios</h2><p>Creá y actualizá accesos vinculados al número de operario.</p></div><div className="users-toolbar-actions"><label className="search-box"><Icon name="search"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por número, nombre o email"/></label><button className="button button-primary" onClick={openCreate}>＋ Nuevo operario</button></div></div>
      {error && <div className="notice error" role="alert"><span>!</span>{error}</div>}
      {success && <div className="notice success" role="status"><span>✓</span>{success}<button aria-label="Cerrar mensaje" onClick={() => setSuccess("")}>×</button></div>}
      {loading ? <div className="users-loading">Cargando operarios…</div> : filteredUsers.length ? <div className="vale-table-wrap"><table className="vale-table users-table"><thead><tr><th>Número</th><th>Operario</th><th>Email de acceso</th><th>Estado</th><th>Acceso</th><th>Acciones</th></tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id}><td><strong>{user.codigo}</strong></td><td><strong>{user.nombre}</strong></td><td>{user.email || "—"}</td><td><span className={`user-state ${user.activo ? "active" : "inactive"}`}><i/>{user.activo ? "Activo" : "De baja"}</span></td><td>{user.pin_configurado ? <span className="password-state">PIN configurado</span> : user.pin_habilitado ? <span className="password-state pending">PIN pendiente</span> : user.debe_cambiar_clave ? <span className="password-state pending">Cambio pendiente</span> : <span className="password-state">Configurada</span>}</td><td><div className="user-actions"><button type="button" onClick={() => openEdit(user)}>Editar</button>{user.activo && <button type="button" onClick={() => { setResetTarget(user); setError(""); }}>Restablecer clave</button>}<button type="button" className={user.activo ? "danger-action" : ""} onClick={() => user.activo ? setRemoveTarget(user) : void toggleActive(user)}>{user.activo ? "Dar de baja" : "Reactivar"}</button></div></td></tr>)}</tbody></table></div> : <EmptyState title={query ? "Sin coincidencias" : "Todavía no hay operarios"} description={query ? "Probá con otro número, nombre o email." : "Creá el primer acceso para empezar a administrar el directorio."}/>}
    </section>

    {formOpen && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="user-form-title"><div className="modal-heading"><div><span className="eyebrow">DIRECTORIO DE OPERARIOS</span><h2 id="user-form-title">{editing ? "Editar operario" : "Nuevo operario"}</h2></div><button className="icon-button" onClick={() => setFormOpen(false)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">{editing ? "Actualizá los datos de acceso y perfil." : "Se generará una contraseña temporal de un solo uso."}</p><form className="user-form" onSubmit={saveUser}><Field label="Número de operario"><input value={form.codigo} onChange={(event) => setForm({ ...form, codigo: event.target.value })} required/></Field><Field label="Nombre y apellido"><input value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} required/></Field><Field label="Email de acceso"><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required/></Field>{error && <div className="notice error"><span>!</span>{error}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={() => setFormOpen(false)}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear acceso"}</button></div></form></section></div>}

    {resetTarget && <div className="overlay" role="presentation"><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="reset-user-title"><div className="modal-heading"><div><span className="eyebrow">RESTABLECER ACCESO</span><h2 id="reset-user-title">{resetTarget.nombre}</h2></div><button className="icon-button" onClick={() => setResetTarget(null)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">{resetTarget.pin_habilitado ? "Se creará una clave temporal. El operario deberá usarla una vez para elegir un nuevo PIN." : "Se reemplazará su contraseña actual. El operario deberá iniciar con la clave temporal y crear una nueva antes de continuar."}</p>{error && <div className="notice error"><span>!</span>{error}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={() => setResetTarget(null)}>Cancelar</button><button type="button" className="button button-primary" disabled={saving} onClick={() => void resetPassword()}>{saving ? "Restableciendo…" : resetTarget.pin_habilitado ? "Restablecer acceso" : "Restablecer contraseña"}</button></div></section></div>}

    {removeTarget && <div className="overlay" role="presentation"><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="remove-user-title"><div className="modal-heading"><div><span className="eyebrow">BAJA DE ACCESO</span><h2 id="remove-user-title">¿Dar de baja a {removeTarget.nombre}?</h2></div><button className="icon-button" onClick={() => setRemoveTarget(null)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">El operario conservará su registro histórico, pero ya no podrá iniciar sesión ni operar.</p><div className="load-confirm-actions"><button className="button button-quiet" onClick={() => setRemoveTarget(null)}>Cancelar</button><button className="button button-danger" disabled={saving} onClick={() => void toggleActive(removeTarget)}>{saving ? "Procesando…" : "Dar de baja"}</button></div></section></div>}

    {temporaryCredential && <div className="overlay" role="presentation"><section className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="temp-password-title"><span className="confirmation-check"><Icon name="check"/></span><span className="eyebrow">ENTREGÁ ESTA CLAVE AL OPERARIO</span><h2 id="temp-password-title">Acceso temporal listo</h2><p>{temporaryCredential.user.nombre} ingresará con su número de operario y esta contraseña. El sistema le pedirá crear una nueva.</p><div className="temporary-password">{temporaryCredential.password}</div><button className="button button-quiet button-wide" onClick={() => { void navigator.clipboard?.writeText(temporaryCredential.password).then(() => setCopied(true)); }}>{copied ? "Copiada" : "Copiar contraseña"}</button><button className="button button-primary button-wide" onClick={() => { setTemporaryCredential(null); setCopied(false); }}>Ya la entregué</button></section></div>}
  </div>;
}

function PlayerProfilePicker({ profiles, loading, error, onSelect, onBack }: {
  profiles: PlayerProfile[];
  loading: boolean;
  error: string;
  onSelect: (profile: PlayerProfile) => void;
  onBack: () => void;
}) {
  return <main className="login-page"><section className="login-card player-picker-card">
    <Brand />
    <button className="back-link" onClick={onBack}>← Volver a perfiles</button>
    <div className="welcome-copy"><span className="eyebrow">ACCESO DE PLAYERO</span><h1>Elegí tu perfil</h1><p>Seleccioná tu nombre para continuar.</p></div>
    {error && <div className="notice error" role="alert"><span>!</span>{error}</div>}
    {loading ? <div className="users-loading">Cargando playeros…</div> : profiles.length ? <div className="player-profile-grid">{profiles.map((profile) => <button className="player-profile-card" key={profile.codigo} onClick={() => onSelect(profile)}><strong>{profile.nombre}</strong></button>)}</div> : !error ? <EmptyState title="No hay playeros habilitados" description="Administración puede revisar los perfiles de operarios." /> : null}
    <p className="login-footnote">YPF · San Cristóbal <span>•</span> Acceso exclusivo</p>
  </section></main>;
}

function LoginCard({ role, selectedPlayer, playerPinMode, pin, setPin, repeatPin, setRepeatPin, credentials, setCredentials, notice, busy, onSubmit, onBack }: {
  role: Role;
  selectedPlayer: PlayerProfile | null;
  playerPinMode: PlayerPinMode;
  pin: string;
  setPin: React.Dispatch<React.SetStateAction<string>>;
  repeatPin: string;
  setRepeatPin: React.Dispatch<React.SetStateAction<string>>;
  credentials: { username: string; code: string; password: string; newPassword: string; repeatPassword: string };
  setCredentials: React.Dispatch<React.SetStateAction<{ username: string; code: string; password: string; newPassword: string; repeatPassword: string }>>;
  notice: { type: "success" | "error" | "info"; text: string } | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
}) {
  const info = profileInfo[role];
  const pinSetup = role === "playeros" && playerPinMode === "setup";
  const pinLogin = role === "playeros" && playerPinMode === "pin";
  const checkingPinMode = role === "playeros" && playerPinMode === "loading";
  const pinModeError = role === "playeros" && playerPinMode === "error";
  const description = pinSetup
    ? "Primer ingreso: validá tu contraseña actual y elegí tu PIN personal."
    : pinLogin
      ? "Ingresá tu PIN personal para continuar."
      : role === "playeros"
        ? "Ingresá tu contraseña para continuar."
        : info.description;

  return <main className="login-page"><section className="login-card"><Brand /><button className="back-link" onClick={onBack}>{role === "playeros" ? "← Elegir otro playero" : "← Volver a perfiles"}</button><div className="welcome-copy"><span className="eyebrow">ACCESO SEGURO</span><h1>{role === "playeros" && selectedPlayer ? selectedPlayer.nombre : info.title}</h1><p>{description}</p></div>
    {notice && <div className={`notice ${notice.type}`} role="alert"><span>!</span>{notice.text}</div>}
    {checkingPinMode ? <div className="users-loading">Verificando modo de acceso…</div> : pinModeError ? null : <form className="login-form" onSubmit={onSubmit}>
      {role === "bases" && <Field label="Usuario"><input autoComplete="username" value={credentials.username} onChange={(e) => setCredentials((current) => ({ ...current, username: e.target.value }))} placeholder="basesysoluciones" required /></Field>}
      {(role === "admin" || role === "bases" || (role === "playeros" && playerPinMode === "password") || pinSetup) && <Field label={pinSetup ? "Contraseña actual (solo para el primer ingreso)" : "Contraseña"}><input type="password" autoComplete="current-password" value={credentials.password} onChange={(e) => setCredentials((current) => ({ ...current, password: e.target.value }))} placeholder={pinSetup ? "Ingresá tu contraseña actual" : "Ingresá tu contraseña"} required /></Field>}
      {(pinSetup || pinLogin) && <Field label="PIN de 4 dígitos" className="pin-entry-field"><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" autoFocus={pinLogin} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" required /></Field>}
      {pinSetup && <Field label="Repetir PIN" className="pin-entry-field"><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={repeatPin} onChange={(e) => setRepeatPin(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" required /></Field>}
      <button className="button button-primary button-wide" disabled={busy || checkingPinMode}>{busy ? "Verificando…" : pinSetup ? "Guardar PIN y entrar" : "Ingresar"}<Icon name="arrow" /></button>
    </form>}
    <p className="login-footnote">YPF · San Cristóbal <span>•</span> Acceso exclusivo</p></section></main>;
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={["field", className].filter(Boolean).join(" ")}><span>{label}</span>{children}</label>;
}

function PinChangeDialog({ form, setForm, notice, busy, onSubmit, onClose }: {
  form: { currentPin: string; newPin: string; repeatPin: string };
  setForm: React.Dispatch<React.SetStateAction<{ currentPin: string; newPin: string; repeatPin: string }>>;
  notice: { type: "success" | "error"; text: string } | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  return <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="change-pin-title">
    <div className="modal-heading"><div><span className="eyebrow">SEGURIDAD DEL PERFIL</span><h2 id="change-pin-title">Cambiar PIN</h2></div><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Cerrar">×</button></div>
    <p className="load-confirm-copy">Ingresá tu PIN actual y elegí uno nuevo de exactamente 4 números.</p>
    <form className="user-form" onSubmit={onSubmit}>
      <Field label="PIN actual"><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={form.currentPin} onChange={(event) => setForm((current) => ({ ...current, currentPin: event.target.value.replace(/\D/g, "").slice(0, 4) }))} required /></Field>
      <Field label="PIN nuevo"><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={form.newPin} onChange={(event) => setForm((current) => ({ ...current, newPin: event.target.value.replace(/\D/g, "").slice(0, 4) }))} required /></Field>
      <Field label="Repetir PIN nuevo"><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={form.repeatPin} onChange={(event) => setForm((current) => ({ ...current, repeatPin: event.target.value.replace(/\D/g, "").slice(0, 4) }))} required /></Field>
      {notice && <div className={`notice ${notice.type}`} role="alert"><span>{notice.type === "success" ? "✓" : "!"}</span>{notice.text}</div>}
      <div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={onClose} disabled={busy}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar PIN"}</button></div>
    </form>
  </section></div>;
}

function StatCard({ label, value, tone, icon, hint = "vales en el sistema" }: { label: string; value: number; tone: string; icon: "ticket" | "clock" | "check"; hint?: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} /></div><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>;
}

function BasesDashboard({ vales, busy, onCreate, onOpenList }: { vales: Vale[]; busy: boolean; onCreate: (event: FormEvent<HTMLFormElement>) => Promise<boolean>; onOpenList: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [tankFull, setTankFull] = useState(false);
  const [liters, setLiters] = useState("");

  async function submitVale(event: FormEvent<HTMLFormElement>) {
    const saved = await onCreate(event);
    if (saved) {
      setTankFull(false);
      setLiters("");
      setShowForm(false);
    }
  }

  return <div className="dashboard-stack">
    <div className="stats-grid">
      <StatCard label="Total registrados" value={vales.length} tone="blue" icon="ticket"/>
      <StatCard label="Disponibles" value={vales.filter((vale) => vale.estado === "disponible").length} tone="green" icon="check"/>
      <StatCard label="Utilizados" value={vales.filter((vale) => vale.estado === "utilizado").length} tone="violet" icon="clock"/>
    </div>
    <section className="content-card action-panel">
      <div className="card-heading"><div className="heading-icon blue"><Icon name="fuel" /></div><div><h2>¿Qué necesitás hacer?</h2><p>Elegí una acción para administrar los vales emitidos.</p></div></div>
      <div className="action-grid">
        <button className="action-tile primary-tile" onClick={() => setShowForm(true)}><span className="tile-icon"><Icon name="ticket" /></span><span><strong>Registrar nuevo vale</strong><small>Emití un vale para un empleado</small></span><Icon name="arrow" /></button>
        <button className="action-tile" onClick={onOpenList}><span className="tile-icon tile-icon-muted"><Icon name="ticket" /></span><span><strong>Ver vales registrados</strong><small>Buscá y revisá los vales emitidos</small></span><Icon name="arrow" /></button>
      </div>
    </section>
    {showForm && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setShowForm(false); }}><section className="detail-modal vale-form-modal" role="dialog" aria-modal="true" aria-labelledby="new-vale-title">
      <div className="modal-heading"><div><span className="eyebrow">EMISIÓN DE VALES</span><h2 id="new-vale-title">Registrar nuevo vale</h2></div><button type="button" className="icon-button" onClick={() => { if (!busy) setShowForm(false); }} aria-label="Cerrar">×</button></div>
      <p className="load-confirm-copy">Completá la información que figura en el vale de la empresa.</p>
      <form className="form-grid" onSubmit={(event) => { event.preventDefault(); void submitVale(event); }}>
        <Field label="Número de vale"><input name="numero" placeholder="Ej. 008245" required /></Field>
        <Field label="Tipo de combustible"><select name="combustible" defaultValue="" required><option value="" disabled>Seleccionar combustible</option><option>Nafta Super</option><option>Infinia</option><option>Diesel 500</option><option>Infinia Diesel</option></select></Field>
        <Field label="Litros autorizados"><input name="litros" type="number" min="0.01" step="0.01" placeholder={tankFull ? "No se ingresan litros" : "Ej. 50"} value={tankFull ? "" : liters} onChange={(event) => setLiters(event.target.value)} disabled={tankFull} required={!tankFull} /></Field>
        <label className="checkbox-field"><input name="tanque_lleno" type="checkbox" checked={tankFull} onChange={(event) => { setTankFull(event.target.checked); if (event.target.checked) setLiters(""); }}/><span className="checkbox-copy"><strong>Tanque lleno</strong><small>Marcá esta opción si el vale autoriza llenar el tanque.</small></span></label>
        <Field label="Patente"><input name="patente" placeholder="Ej. AB123CD" required /></Field>
        <Field label="Vehículo / modelo"><input name="vehiculo" placeholder="Ej. Toyota Hilux" /></Field>
        <Field label="Conductor"><input name="conductor" placeholder="Nombre y apellido" required /></Field>
        <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? "Registrando…" : "Registrar vale"}</button><button className="button button-quiet" type="button" disabled={busy} onClick={() => { setShowForm(false); setTankFull(false); setLiters(""); }}>Cancelar</button></div>
      </form>
    </section></div>}
    {vales.length > 0 && <section className="content-card recent-card"><div className="section-heading"><div><h2>&Uacute;ltimos vales emitidos</h2><p>Una vista r&aacute;pida de la actividad reciente.</p></div><button className="text-button" onClick={onOpenList}>Ver todos <Icon name="arrow" /></button></div><div className="compact-list">{vales.slice(0, 4).map((vale, index) => <ValeRow key={`${vale.numero_vale}-${index}`} vale={vale} onClick={onOpenList} />)}</div></section>}
  </div>;
}
function AdminDashboard({ vales, onOpenList }: { vales: Vale[]; onOpenList: () => void }) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const mondayOffset = (now.getDay() + 6) % 7;
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - mondayOffset);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const countLoadedSince = (start: Date) => vales.filter((vale) => {
    if (!isLoadedVale(vale) || !vale.fecha_carga) return false;
    const loadedAt = new Date(vale.fecha_carga);
    return !Number.isNaN(loadedAt.getTime()) && loadedAt >= start && loadedAt <= now;
  }).length;
  const recent = [...vales]
    .sort((a, b) => new Date(b.fecha_carga || b.fecha_emision || 0).getTime() - new Date(a.fecha_carga || a.fecha_emision || 0).getTime())
    .slice(0, 5);

  return <div className="dashboard-stack">
    <div className="stats-grid">
      <StatCard label="Cargas de hoy" value={countLoadedSince(today)} tone="blue" icon="ticket" hint="vales cargados" />
      <StatCard label="Cargas esta semana" value={countLoadedSince(weekStart)} tone="green" icon="check" hint="desde el lunes" />
      <StatCard label="Cargas este mes" value={countLoadedSince(monthStart)} tone="violet" icon="clock" hint="desde el día 1" />
    </div>
    <section className="content-card recent-card">
      <div className="section-heading"><div><h2>Historial de vales</h2><p>Número, disponibilidad, playero y fecha de carga.</p></div><button className="text-button" onClick={onOpenList}>Ver historial <Icon name="arrow" /></button></div>
      {recent.length ? <AdminValeRows vales={recent} /> : <EmptyState title="Todavía no hay vales" description="Los números aparecerán acá cuando se registren." />}
    </section>
  </div>;
}

function AdminValeList({ vales, exportVales, query, setQuery, onExport }: { vales: Vale[]; exportVales: Vale[]; query: string; setQuery: (value: string) => void; onExport: (period: ExportPeriod) => void }) {
  const [dateFilter, setDateFilter] = useState("");
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportPeriod, setExportPeriod] = useState<ExportPeriod | null>(null);
  const loadedCount = exportVales.filter(isLoadedVale).length;
  const exportCounts: Record<ExportPeriod, number> = {
    today: getLoadedValesForPeriod(exportVales, "today").length,
    week: getLoadedValesForPeriod(exportVales, "week").length,
    all: loadedCount,
  };
  const visibleVales = dateFilter
    ? vales.filter((vale) => buenosAiresDate(vale.fecha_carga) === dateFilter)
    : vales;
  const closeExportModal = () => {
    setExportModalOpen(false);
    setExportPeriod(null);
  };
  const confirmExport = () => {
    if (!exportPeriod || exportCounts[exportPeriod] === 0) return;
    onExport(exportPeriod);
    closeExportModal();
  };

  return <>
    <section className="content-card list-card">
      <div className="section-heading list-heading"><div><h2>Historial de vales</h2><p>{visibleVales.length} {visibleVales.length === 1 ? "resultado" : "resultados"}</p></div><div className="history-filters"><label className="search-box"><Icon name="search" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Número o nombre de playero…" /></label><label className="date-search"><span>Fecha de carga</span><input aria-label="Filtrar por fecha de carga" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} /></label><button type="button" className="button button-quiet export-excel-button" onClick={() => { setExportPeriod(null); setExportModalOpen(true); }} disabled={!loadedCount} title={loadedCount ? "Elegir período para descargar" : "Todavía no hay vales cargados"}><Icon name="download" />Descargar Excel{loadedCount ? ` (${loadedCount})` : ""}</button></div></div>
      {visibleVales.length ? <AdminValeRows vales={visibleVales} /> : <EmptyState title={query || dateFilter ? "Sin coincidencias" : "Todavía no hay vales"} description={query || dateFilter ? "Probá con otro número, playero o fecha de carga." : "Los números aparecerán acá cuando se registren."} />}
    </section>
    {exportModalOpen && <div className="overlay export-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeExportModal(); }}><section className="detail-modal export-modal" role="dialog" aria-modal="true" aria-labelledby="export-modal-title"><div className="modal-heading"><div><span className="eyebrow">EXPORTAR HISTORIAL</span><h2 id="export-modal-title">Elegí el período</h2></div><button type="button" className="icon-button" onClick={closeExportModal} aria-label="Cerrar">×</button></div><p className="export-modal-copy">El Excel incluirá únicamente los vales cargados en el período seleccionado.</p><div className="export-period-options" role="radiogroup" aria-label="Período de vales a exportar">{(["today", "week", "all"] as const).map((period) => <button key={period} type="button" role="radio" aria-checked={exportPeriod === period} className={`export-period-option${exportPeriod === period ? " selected" : ""}`} onClick={() => setExportPeriod(period)}><span className="export-period-radio" aria-hidden="true">{exportPeriod === period ? <i /> : null}</span><span className="export-period-label"><strong>{period === "today" ? "Hoy" : period === "week" ? "Esta semana" : "Todos los vales"}</strong><small>{period === "week" ? "De lunes a domingo" : period === "all" ? "Historial completo" : "Cargas de hoy"}</small></span><span className="export-period-count">{exportCounts[period]}</span></button>)}</div>{exportPeriod && exportCounts[exportPeriod] === 0 && <p className="export-empty-period" role="status">No hay vales cargados en este período.</p>}<div className="load-confirm-actions export-modal-actions"><button type="button" className="button button-quiet" onClick={closeExportModal}>Cancelar</button><button type="button" className="button button-primary" onClick={confirmExport} disabled={!exportPeriod || exportCounts[exportPeriod] === 0}><Icon name="download" />Descargar Excel</button></div></section></div>}
  </>;
}

function AdminValeRows({ vales }: { vales: Vale[] }) {
  return <div className="vale-table-wrap"><table className="vale-table admin-history-table"><thead><tr><th>Número de vale</th><th>Disponibilidad</th><th>Playero</th><th>Fecha y hora</th></tr></thead><tbody>
    {vales.map((vale, index) => <tr key={`${vale.numero_vale || "vale"}-${index}`}><td><strong>#{vale.numero_vale || "—"}</strong></td><td><StatusBadge status={vale.estado} /></td><td>{vale.playero || <span className="muted">—</span>}</td><td>{displayDate(vale.fecha_carga)}</td></tr>)}
  </tbody></table></div>;
}

function isLoadedVale(vale: Vale) {
  return vale.estado?.toLowerCase() === "utilizado" || Boolean(vale.playero) || Boolean(vale.fecha_carga);
}

function buenosAiresWeekRange(value = new Date()) {
  const today = buenosAiresDate(value.toISOString());
  const [year, month, day] = today.split("-").map(Number);
  const monday = new Date(Date.UTC(year, month - 1, day));
  const weekday = monday.getUTCDay() || 7;
  monday.setUTCDate(monday.getUTCDate() - weekday + 1);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { start: monday.toISOString().slice(0, 10), end: sunday.toISOString().slice(0, 10) };
}

function getLoadedValesForPeriod(vales: Vale[], period: ExportPeriod, value = new Date()) {
  const loadedVales = vales.filter(isLoadedVale);
  if (period === "today") {
    const today = buenosAiresDate(value.toISOString());
    return loadedVales.filter((vale) => buenosAiresDate(vale.fecha_carga) === today)
      .sort((a, b) => new Date(b.fecha_carga || 0).getTime() - new Date(a.fecha_carga || 0).getTime());
  }
  if (period === "week") {
    const { start, end } = buenosAiresWeekRange(value);
    return loadedVales.filter((vale) => {
      const date = buenosAiresDate(vale.fecha_carga);
      return date >= start && date <= end;
    }).sort((a, b) => new Date(b.fecha_carga || 0).getTime() - new Date(a.fecha_carga || 0).getTime());
  }
  return loadedVales.sort((a, b) => new Date(b.fecha_carga || 0).getTime() - new Date(a.fecha_carga || 0).getTime());
}

function downloadLoadedValesExcel(vales: Vale[], period: ExportPeriod) {
  const loadedVales = getLoadedValesForPeriod(vales, period);
  const weekRange = buenosAiresWeekRange();
  const periodLabel = period === "today" ? "Hoy" : period === "week" ? `Esta semana (${weekRange.start} al ${weekRange.end})` : "Todos los vales";
  const rows: (string | number)[][] = [
    ["Historial de vales cargados por playeros"],
    ["Período", periodLabel],
    ["Generado el", displayDate(new Date().toISOString())],
    [],
    ["N\u00famero de vale", "Playero que realiz\u00f3 la carga", "Fecha y hora de carga"],
    ...loadedVales.map((vale) => [
      vale.numero_vale == null ? "" : String(vale.numero_vale),
      vale.playero || "",
      vale.fecha_carga ? displayDate(vale.fecha_carga) : "",
    ]),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
  worksheet["!cols"] = [{ wch: 20 }, { wch: 38 }, { wch: 27 }];
  worksheet["!rows"] = [{ hpt: 28 }, { hpt: 20 }, { hpt: 20 }, { hpt: 8 }, { hpt: 24 }];
  worksheet["!autofilter"] = { ref: "A5:C" + Math.max(5, 5 + loadedVales.length) };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Vales cargados");
  const now = new Date();
  const dateStamp = buenosAiresDate(now.toISOString()).replace(/-/g, "");
  const periodSuffix = period === "week" ? `semana_${weekRange.start.replace(/-/g, "")}_${weekRange.end.replace(/-/g, "")}` : period === "today" ? "hoy" : "todos";
  XLSX.writeFile(workbook, `vales_cargados_${periodSuffix}_${dateStamp}.xlsx`);
}

function ValeList({ vales, exportVales, query, setQuery, onSelect, onExport, emptyText, isAdmin = false }: { vales: Vale[]; exportVales?: Vale[]; query: string; setQuery: (value: string) => void; onSelect: (vale: Vale) => void; onExport?: () => void; emptyText: string; isAdmin?: boolean }) {
  const loadedCount = (exportVales || vales).filter(isLoadedVale).length;
  return <section className="content-card list-card">
    <div className="section-heading list-heading"><div><h2>Todos los vales</h2><p>{vales.length} {vales.length === 1 ? "resultado" : "resultados"}</p></div><div className="list-actions"><label className="search-box"><Icon name="search"/><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por vale, patente, conductor…" /></label>{isAdmin && <button type="button" className="button button-quiet export-excel-button" onClick={onExport} disabled={!loadedCount} title={loadedCount ? "Descargar todos los vales cargados" : "Todavía no hay vales cargados"}><Icon name="download"/>Descargar Excel{loadedCount ? " (" + loadedCount + ")" : ""}</button>}</div></div>
    {vales.length ? <div className="vale-table-wrap"><table className="vale-table"><thead><tr><th>Número</th><th>Estado</th><th>Combustible</th><th>Patente</th><th>Conductor</th><th>Playero</th></tr></thead><tbody>{vales.map((vale, index) => <tr key={String(vale.numero_vale || "vale") + "-" + index} onClick={() => onSelect(vale)}><td><strong>#{vale.numero_vale || "—"}</strong><small>{displayDate(vale.fecha_emision)}</small></td><td><StatusBadge status={vale.estado}/></td><td>{vale.tipo_combustible || "—"}<small>{litersLabel(vale)}</small></td><td>{vale.patente || "—"}</td><td>{vale.conductor || "—"}</td><td>{vale.playero || <span className="muted">Pendiente</span>}</td></tr>)}</tbody></table></div> : <EmptyState title={query ? "Sin coincidencias" : "Sin vales para mostrar"} description={query ? "Probá con otro número, patente o nombre." : emptyText}/>}
  </section>;
}
function ValeRow({ vale, onClick }: { vale: Vale; onClick: () => void }) {
  return <button className="vale-row" onClick={onClick}><span className="row-ticket"><Icon name="ticket" /></span><span className="row-main"><strong>Vale #{vale.numero_vale || "—"}</strong><small>{vale.tipo_combustible || "Combustible sin especificar"} · {vale.patente || "Sin patente"}</small></span><StatusBadge status={vale.estado}/><span className="row-date">{displayDate(vale.fecha_emision)}</span></button>;
}

function StatusBadge({ status }: { status?: string }) {
  const normalized = (status || "disponible").toLowerCase();
  return <span className={`status-badge ${normalized === "utilizado" ? "used" : "available"}`}><i />{normalized === "utilizado" ? "Utilizado" : "Disponible"}</span>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name="ticket" /></span><strong>{title}</strong><p>{description}</p></div>;
}

function PlayerDashboard({ valeNumber, setValeNumber, busy, onSubmit, result, alreadyUsed, canLoad, onLoad, onReset }: {
  valeNumber: string; setValeNumber: (value: string) => void; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  result: Vale | null; alreadyUsed: boolean; canLoad: boolean; onLoad: () => void; onReset: () => void;
}) {
  return <div className="player-layout"><section className="content-card lookup-card"><div className="lookup-art"><div className="lookup-ring"><Icon name="ticket" /></div><span>YPF</span></div><div className="lookup-content"><span className="eyebrow">CONSULTA DE VALES</span><h2>Verificá un vale</h2><p>Ingresá el número que aparece en el comprobante para consultar su estado.</p><form className="lookup-form" onSubmit={onSubmit}><Field label="Número de vale"><input value={valeNumber} onChange={(e) => setValeNumber(e.target.value)} placeholder="Ej. 008245" autoFocus required /></Field><button className="button button-primary" disabled={busy}>{busy ? "Consultando…" : "Consultar estado"}<Icon name="arrow" /></button></form></div></section>
    {result && <div className="overlay result-overlay"><section className="detail-modal result-modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div className="result-query-head"><span className="eyebrow">RESULTADO DE LA CONSULTA</span><h2 id="result-title">Vale #{result.numero_vale || valeNumber}</h2><StatusBadge status={alreadyUsed ? "utilizado" : result.estado}/></div>
      <div className={`result-callout ${alreadyUsed ? "warning" : "good"}`}><span>{alreadyUsed ? "!" : "✓"}</span><div><strong>{alreadyUsed ? "Este vale ya fue utilizado" : "Este vale está disponible"}</strong><small>{alreadyUsed ? "El número consultado ya fue utilizado." : "Confirmá para registrar la carga a tu nombre."}</small></div></div>
      <div className="form-actions result-modal-actions">{canLoad && <button className="button button-primary" onClick={onLoad} disabled={busy}>{busy ? "Cargando…" : "Cargar vale"}</button>}<button className="button button-quiet" onClick={onReset}>{alreadyUsed ? "Cerrar" : "Volver"}</button></div>
    </section></div>}
    <div className="tip-banner"><span>i</span><p>La consulta muestra únicamente si el número existe y si está disponible o ya fue utilizado.</p></div></div>;
}

function Detail({ label, value }: { label: string; value?: string | number }) {
  return <div className="detail-item"><small>{label}</small><strong>{value || "—"}</strong></div>;
}

function ValeDetail({ vale, onClose }: { vale: Vale; onClose: () => void }) {
  return <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div className="modal-heading"><div><span className="eyebrow">DETALLE DEL VALE</span><h2 id="detail-title">Vale #{vale.numero_vale || "—"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar detalle">×</button></div><div className="modal-status"><StatusBadge status={vale.estado}/><span>Emitido {displayDate(vale.fecha_emision)}</span></div><div className="detail-grid"><Detail label="Combustible" value={vale.tipo_combustible}/><Detail label="Litros autorizados" value={litersLabel(vale)}/><Detail label="Patente" value={vale.patente}/><Detail label="Vehículo" value={vale.vehiculo}/><Detail label="Conductor" value={vale.conductor}/><Detail label="Playero" value={vale.playero || "Pendiente de utilización"}/><Detail label="Fecha de carga" value={displayDate(vale.fecha_carga)}/></div><button className="button button-primary button-wide" onClick={onClose}>Volver al listado</button></section></div>;
}

function ConfirmationModal({ confirmation, onClose }: { confirmation: Confirmation; onClose: () => void }) {
  const failed = confirmation.kind === "error";
  return <div className="overlay confirmation-overlay" role="presentation"><section className={`confirmation-modal ${failed ? "failed" : ""}`} role="dialog" aria-modal="true" aria-labelledby="confirmation-title"><span className="confirmation-check">{failed ? "!" : <Icon name="check"/>}</span><span className="eyebrow">{failed ? "NO SE PUDO COMPLETAR" : "OPERACIÓN COMPLETADA"}</span><h2 id="confirmation-title">{confirmation.title}</h2><p>{confirmation.message}</p><div className="confirmation-detail">{confirmation.detail}</div><button className={`button ${failed ? "button-quiet" : "button-primary"} button-wide`} onClick={onClose}>{confirmation.buttonLabel || (failed ? "Cerrar" : "Entendido")}</button></section></div>;
}




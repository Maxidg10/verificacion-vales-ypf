"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import * as XLSX from "xlsx";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Role = "bases" | "playeros" | "admin";
type Confirmation = { kind: "success" | "error"; title: string; message: string; detail: string };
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
type Screen = "resumen" | "vales" | "usuarios";
type ManagedUser = { id: string; codigo: string; nombre: string; email: string; debe_cambiar_clave: boolean; activo: boolean };

const profileInfo: Record<Role, { title: string; description: string; initials: string; icon: "building" | "fuel" | "admin" }> = {
  bases: { title: "Bases y Soluciones", description: "Emisión y seguimiento de vales", initials: "BS", icon: "building" },
  playeros: { title: "Playeros", description: "Consulta y registro de cargas", initials: "PL", icon: "fuel" },
  admin: { title: "Administración YPF", description: "Control e historial", initials: "AD", icon: "admin" },
};

const adminEmail = "maxudiaz14@gmail.com";
const basesEmail = "maxudiaz14+basesysoluciones@gmail.com";

function displayDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("es-AR");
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

function Icon({ name }: { name: "home" | "ticket" | "users" | "logout" | "search" | "fuel" | "clock" | "check" | "arrow" | "building" | "admin" | "download" }) {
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
  const [needsPassword, setNeedsPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [vales, setVales] = useState<Vale[]>([]);
  const [query, setQuery] = useState("");
  const [selectedVale, setSelectedVale] = useState<Vale | null>(null);
  const [pendingVale, setPendingVale] = useState<Vale | null>(null);
  const [showLoadConfirmation, setShowLoadConfirmation] = useState(false);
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
      setShowLoadConfirmation(false);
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
    const { data, error } = await supabase.rpc("historial_vales_completo");
    if (error) throw error;
    setVales((data || []) as Vale[]);
  }, [supabase]);

  const enterRole = useCallback(async (nextRole: Role) => {
    setRole(nextRole);
    setAuthenticated(true);
    setScreen("resumen");
    setPreviousScreen(null);
    setNotice(null);
    setQuery("");
    if (nextRole === "bases") await loadBases();
    if (nextRole === "admin") await loadAdmin();
  }, [loadAdmin, loadBases]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active || !session?.user.email) return;
      try {
        if (session.user.email.toLowerCase() === basesEmail) {
          await enterRole("bases");
        } else if (session.user.email.toLowerCase() === adminEmail) {
          await enterRole("admin");
        } else {
          const { data, error } = await supabase.rpc("mi_operario");
          if (error) throw error;
          setOperario(data as Operario);
          setNeedsPassword(Boolean((data as Operario).debe_cambiar_clave || session.user.user_metadata?.must_change_password));
          await enterRole("playeros");
        }
      } catch {
        await supabase.auth.signOut();
        if (active) {
          setAuthenticated(false);
          setRole(null);
        }
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, [enterRole, supabase]);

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
        const { data: email, error: lookupError } = await supabase.rpc("correo_login_operario", { p_codigo: credentials.code.trim() });
        if (lookupError) throw lookupError;
        if (!email) throw new Error("El código de playero no está autorizado.");
        const { error } = await supabase.auth.signInWithPassword({ email, password: credentials.password });
        if (error) throw error;
        const { data, error: profileError } = await supabase.rpc("mi_operario");
        if (profileError) throw profileError;
        setOperario(data as Operario);
        setNeedsPassword(Boolean((data as Operario).debe_cambiar_clave || (await supabase.auth.getUser()).data.user?.user_metadata?.must_change_password));
        await enterRole("playeros");
      } else if (role === "admin") {
        const { error } = await supabase.auth.signInWithPassword({ email: adminEmail, password: credentials.password });
        if (error) throw error;
        await enterRole("admin");
      }
      setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });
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

  async function signOut() {
    await supabase.auth.signOut();
    setRole(null);
    setAuthenticated(false);
    setScreen("resumen");
    setPreviousScreen(null);
    setOperario(null);
    setNeedsPassword(false);
    setVales([]);
    setResultVale(null);
    setPendingVale(null);
    setShowLoadConfirmation(false);
    setSelectedVale(null);
    setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" });
    setNotice(null);
  }

  async function refreshVales() {
    try {
      if (role === "bases") await loadBases();
      if (role === "admin") await loadAdmin();
    } catch (error) {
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
      if (!result || result.existe === false || result.no_encontrado === true || returnedNumber == null || String(returnedNumber).trim() === "" || !result.tipo_combustible?.trim()) {
        setResultVale(null);
        setPendingVale(null);
        setAlreadyUsed(false);
        setConfirmation({
          kind: "error",
          title: "Vale no encontrado",
          message: `No existe un vale registrado con el número ${valeNumber.trim().toUpperCase() || "ingresado"}.`,
          detail: "Revisá el número del comprobante e intentá nuevamente.",
        });
        return;
      }
      setResultVale(result);
      setAlreadyUsed(Boolean(result.utilizado));
      if (!result.utilizado) setPendingVale(result);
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
      const { data, error } = await supabase.rpc("cargar_vale", {
        p_numero_vale: valeNumber.trim().toUpperCase(),
        p_playero: operario.nombre,
      });
      if (error) throw error;
      const result = data as { exito?: boolean; numero_vale?: string; playero?: string; fecha_carga?: string };
      if (result.exito) {
        setShowLoadConfirmation(false);
      setResultVale((current) => ({ ...current, numero_vale: result.numero_vale || current?.numero_vale, playero: result.playero, estado: "utilizado", fecha_carga: result.fecha_carga }));
        setAlreadyUsed(true);
        setNotice({ type: "success", text: "Vale cargado correctamente." });
        setConfirmation({
          kind: "success",
          title: "Carga registrada correctamente",
          message: "La operación quedó registrada en el sistema.",
          detail: `Vale #${result.numero_vale || valeNumber} · Playero: ${result.playero || operario.nombre}`,
        });
      } else {
        setShowLoadConfirmation(false);
        setAlreadyUsed(true);
        setResultVale({ ...pendingVale, estado: "utilizado", playero: result.playero, fecha_carga: result.fecha_carga });
        setNotice({ type: "error", text: "Este vale ya fue utilizado." });
      }
      setPendingVale(null);
    } catch (error) {
      setShowLoadConfirmation(false);
      setNotice({ type: "error", text: `No se pudo cargar el vale: ${errorMessage(error)}` });
    } finally {
      setBusy(false);
    }
  }

  const filteredVales = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return vales;
    return vales.filter((vale) => [vale.numero_vale, vale.playero, vale.patente, vale.conductor, vale.tipo_combustible]
      .some((value) => String(value || "").toLowerCase().includes(needle)));
  }, [query, vales]);

  if (!role) {
    return (
      <main className="login-page">
        <section className="login-card">
          <Brand />
          {!role ? (
            <>
              <div className="welcome-copy"><span className="eyebrow">PORTAL INTERNO</span><h1>Ingresar al sistema</h1><p>Elegí el área para continuar</p></div>
              <div className="profile-list">
                {(["bases", "playeros", "admin"] as Role[]).map((item) => (
                  <button className="profile-option" key={item} onClick={() => { setRole(item); setNotice(null); }}>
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

  if (role && !authenticated) {
    return <LoginCard role={role} credentials={credentials} setCredentials={setCredentials} notice={notice} busy={busy} onSubmit={handleLogin} onBack={() => { setRole(null); setNotice(null); setCredentials({ username: "", code: "", password: "", newPassword: "", repeatPassword: "" }); }} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand compact />
        <div className="sidebar-label">ESPACIO DE TRABAJO</div>
        <nav className="side-nav" aria-label="Navegación principal">
          <button className={screen === "resumen" ? "active" : ""} onClick={() => navigateTo("resumen")}><Icon name="home" />Resumen</button>
          {(role === "bases" || role === "admin") && <button className={screen === "vales" ? "active" : ""} onClick={() => navigateTo("vales")}><Icon name="ticket" />{role === "admin" ? "Historial" : "Vales registrados"}</button>}
          {role === "admin" && <button className={screen === "usuarios" ? "active" : ""} onClick={() => navigateTo("usuarios")}><Icon name="users"/>Usuarios</button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="help-dot" /><div><strong>Sistema operativo</strong><small>Conectado a Supabase</small></div></div>
          <button className="sidebar-logout" onClick={signOut}><Icon name="logout" />Cerrar sesión</button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">{(previousScreen || screen !== "resumen" || (role === "playeros" && resultVale)) && <button className="mobile-back" onClick={goBack} aria-label="Volver a la pestaña anterior"><span aria-hidden="true">←</span><span>Volver</span></button>}<div className="breadcrumb"><span>YPF San Cristóbal</span><b>/</b><strong>{profileInfo[role].title}</strong></div></div>
          <div className="topbar-right"><span className="live-status"><i />En línea</span><div className="user-chip"><span>{profileInfo[role].initials}</span><div><strong>{role === "playeros" ? operario?.nombre : profileInfo[role].title}</strong><small>{role === "playeros" ? "Playero" : "Acceso autorizado"}</small></div></div><button className="mobile-logout" onClick={signOut} aria-label="Cerrar sesión" title="Cerrar sesión"><Icon name="logout" /></button></div>
        </header>

        <main className="main-content">
          <div className="page-heading"><div><span className="eyebrow">{role === "admin" ? "CENTRO DE CONTROL" : "GESTIÓN OPERATIVA"}</span><h1>{screen === "usuarios" ? "Usuarios" : screen === "vales" ? (role === "admin" ? "Historial de vales" : "Vales registrados") : `Hola${role === "playeros" && operario ? `, ${operario.nombre}` : ""}`}</h1><p>{screen === "usuarios" ? "Administrá las cuentas y accesos de los operarios." : screen === "vales" ? "Consultá, filtrá y revisá el detalle de los vales." : "Todo lo que necesitás para gestionar las cargas, en un solo lugar."}</p></div>
            {(role === "bases" || role === "admin") && <button className="button button-quiet refresh-button" onClick={() => void refreshVales()} disabled={busy}><span className={busy ? "spin" : ""}>↻</span>Actualizar</button>}
          </div>

          {notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>{notice.text}<button aria-label="Cerrar mensaje" onClick={() => setNotice(null)}>×</button></div>}

          {role === "playeros" && needsPassword ? null : role === "bases" ? (
            screen === "resumen" ? <BasesDashboard vales={vales} busy={busy} onCreate={createVale} onOpenList={() => navigateTo("vales")} /> : <ValeList vales={filteredVales} query={query} setQuery={setQuery} onSelect={setSelectedVale} emptyText="Todavía no hay vales registrados." />
          ) : role === "admin" ? (
            screen === "usuarios" ? <AdminUsers /> : screen === "resumen" ? <AdminDashboard vales={vales} onOpenList={() => navigateTo("vales")} /> : <ValeList vales={filteredVales} exportVales={vales} query={query} setQuery={setQuery} onSelect={setSelectedVale} onExport={() => downloadLoadedValesExcel(vales)} emptyText="No hay vales para mostrar." isAdmin />
          ) : (
            <PlayerDashboard valeNumber={valeNumber} setValeNumber={setValeNumber} busy={busy} onSubmit={consultVale} result={resultVale} alreadyUsed={alreadyUsed} canLoad={Boolean(pendingVale) && !alreadyUsed} onLoad={() => setShowLoadConfirmation(true)} onReset={() => { setResultVale(null); setPendingVale(null); setShowLoadConfirmation(false); setValeNumber(""); setNotice(null); }} />
          )}
        </main>
        <footer className="page-footer"><span>Control de Vales</span><span>YPF San Cristóbal <b>·</b> Sistema interno</span></footer>
      </div>
      {selectedVale && <ValeDetail vale={selectedVale} onClose={() => setSelectedVale(null)} />}
      {showLoadConfirmation && pendingVale && <LoadValeConfirmation vale={pendingVale} fallbackNumber={valeNumber} busy={busy} onCancel={() => setShowLoadConfirmation(false)} onConfirm={() => void loadVale()} />}
      {confirmation && <ConfirmationModal confirmation={confirmation} onClose={() => setConfirmation(null)} />}
      {role === "playeros" && authenticated && needsPassword && <div className="overlay password-overlay"><section className="detail-modal user-form-modal password-change-modal" role="dialog" aria-modal="true" aria-labelledby="password-change-title"><div className="modal-heading"><div><span className="eyebrow">CAMBIO DE CONTRASEÑA OBLIGATORIO</span><h2 id="password-change-title">Creá tu contraseña personal</h2></div></div><p className="load-confirm-copy">Ingresaste con una clave temporal. Elegí una contraseña propia para continuar usando el sistema.</p><form className="user-form" onSubmit={handlePasswordChange}><Field label="Nueva contraseña"><input type="password" minLength={8} autoComplete="new-password" value={credentials.newPassword} onChange={(e) => setCredentials((current) => ({ ...current, newPassword: e.target.value }))} required /></Field><Field label="Repetir contraseña"><input type="password" minLength={8} autoComplete="new-password" value={credentials.repeatPassword} onChange={(e) => setCredentials((current) => ({ ...current, repeatPassword: e.target.value }))} required /></Field>{notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>{notice.text}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={signOut}>Cerrar sesión</button><button className="button button-primary" disabled={busy}>{busy ? "Guardando…" : "Guardar contraseña"}</button></div></form></section></div>}
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? "compact" : ""}`}><Image src="/ypf_logo.jpg" alt="YPF" width={44} height={44} className="brand-mark" priority /><div><strong>Control de vales</strong><small>San Cristóbal</small></div></div>;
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
  const resetCount = users.filter((user) => user.activo && user.debe_cambiar_clave).length;

  return <div className="users-workspace">
    <div className="users-summary"><article><span>Operarios registrados</span><strong>{users.length}</strong></article><article><span>Accesos activos</span><strong>{activeCount}</strong></article><article><span>Cambio de clave pendiente</span><strong>{resetCount}</strong></article></div>
    <section className="content-card users-card">
      <div className="section-heading users-toolbar"><div><h2>Directorio de operarios</h2><p>Creá y actualizá accesos vinculados al número de operario.</p></div><div className="users-toolbar-actions"><label className="search-box"><Icon name="search"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por número, nombre o email"/></label><button className="button button-primary" onClick={openCreate}>＋ Nuevo operario</button></div></div>
      {error && <div className="notice error" role="alert"><span>!</span>{error}</div>}
      {success && <div className="notice success" role="status"><span>✓</span>{success}<button aria-label="Cerrar mensaje" onClick={() => setSuccess("")}>×</button></div>}
      {loading ? <div className="users-loading">Cargando operarios…</div> : filteredUsers.length ? <div className="vale-table-wrap"><table className="vale-table users-table"><thead><tr><th>Número</th><th>Operario</th><th>Email de acceso</th><th>Estado</th><th>Contraseña</th><th>Acciones</th></tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id}><td><strong>{user.codigo}</strong></td><td><strong>{user.nombre}</strong></td><td>{user.email || "—"}</td><td><span className={`user-state ${user.activo ? "active" : "inactive"}`}><i/>{user.activo ? "Activo" : "De baja"}</span></td><td>{user.debe_cambiar_clave ? <span className="password-state pending">Cambio pendiente</span> : <span className="password-state">Configurada</span>}</td><td><div className="user-actions"><button type="button" onClick={() => openEdit(user)}>Editar</button>{user.activo && <button type="button" onClick={() => { setResetTarget(user); setError(""); }}>Restablecer clave</button>}<button type="button" className={user.activo ? "danger-action" : ""} onClick={() => user.activo ? setRemoveTarget(user) : void toggleActive(user)}>{user.activo ? "Dar de baja" : "Reactivar"}</button></div></td></tr>)}</tbody></table></div> : <EmptyState title={query ? "Sin coincidencias" : "Todavía no hay operarios"} description={query ? "Probá con otro número, nombre o email." : "Creá el primer acceso para empezar a administrar el directorio."}/>}
    </section>

    {formOpen && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="user-form-title"><div className="modal-heading"><div><span className="eyebrow">DIRECTORIO DE OPERARIOS</span><h2 id="user-form-title">{editing ? "Editar operario" : "Nuevo operario"}</h2></div><button className="icon-button" onClick={() => setFormOpen(false)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">{editing ? "Actualizá los datos de acceso y perfil." : "Se generará una contraseña temporal de un solo uso."}</p><form className="user-form" onSubmit={saveUser}><Field label="Número de operario"><input value={form.codigo} onChange={(event) => setForm({ ...form, codigo: event.target.value })} required/></Field><Field label="Nombre y apellido"><input value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} required/></Field><Field label="Email de acceso"><input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required/></Field>{error && <div className="notice error"><span>!</span>{error}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={() => setFormOpen(false)}>Cancelar</button><button className="button button-primary" disabled={saving}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear acceso"}</button></div></form></section></div>}

    {resetTarget && <div className="overlay" role="presentation"><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="reset-user-title"><div className="modal-heading"><div><span className="eyebrow">RESTABLECER ACCESO</span><h2 id="reset-user-title">{resetTarget.nombre}</h2></div><button className="icon-button" onClick={() => setResetTarget(null)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">Se reemplazará su contraseña actual. El operario deberá iniciar con la clave temporal y crear una nueva antes de continuar.</p>{error && <div className="notice error"><span>!</span>{error}</div>}<div className="load-confirm-actions"><button type="button" className="button button-quiet" onClick={() => setResetTarget(null)}>Cancelar</button><button type="button" className="button button-primary" disabled={saving} onClick={() => void resetPassword()}>{saving ? "Restableciendo…" : "Restablecer contraseña"}</button></div></section></div>}

    {removeTarget && <div className="overlay" role="presentation"><section className="detail-modal user-form-modal" role="dialog" aria-modal="true" aria-labelledby="remove-user-title"><div className="modal-heading"><div><span className="eyebrow">BAJA DE ACCESO</span><h2 id="remove-user-title">¿Dar de baja a {removeTarget.nombre}?</h2></div><button className="icon-button" onClick={() => setRemoveTarget(null)} aria-label="Cerrar">×</button></div><p className="load-confirm-copy">El operario conservará su registro histórico, pero ya no podrá iniciar sesión ni operar.</p><div className="load-confirm-actions"><button className="button button-quiet" onClick={() => setRemoveTarget(null)}>Cancelar</button><button className="button button-danger" disabled={saving} onClick={() => void toggleActive(removeTarget)}>{saving ? "Procesando…" : "Dar de baja"}</button></div></section></div>}

    {temporaryCredential && <div className="overlay" role="presentation"><section className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="temp-password-title"><span className="confirmation-check"><Icon name="check"/></span><span className="eyebrow">ENTREGÁ ESTA CLAVE AL OPERARIO</span><h2 id="temp-password-title">Acceso temporal listo</h2><p>{temporaryCredential.user.nombre} ingresará con su número de operario y esta contraseña. El sistema le pedirá crear una nueva.</p><div className="temporary-password">{temporaryCredential.password}</div><button className="button button-quiet button-wide" onClick={() => { void navigator.clipboard?.writeText(temporaryCredential.password).then(() => setCopied(true)); }}>{copied ? "Copiada" : "Copiar contraseña"}</button><button className="button button-primary button-wide" onClick={() => { setTemporaryCredential(null); setCopied(false); }}>Ya la entregué</button></section></div>}
  </div>;
}

function LoginCard({ role, credentials, setCredentials, notice, busy, onSubmit, onBack }: {
  role: Role;
  credentials: { username: string; code: string; password: string; newPassword: string; repeatPassword: string };
  setCredentials: React.Dispatch<React.SetStateAction<{ username: string; code: string; password: string; newPassword: string; repeatPassword: string }>>;
  notice: { type: "success" | "error" | "info"; text: string } | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onBack: () => void;
}) {
  const info = profileInfo[role];
  return <main className="login-page"><section className="login-card"><Brand /><button className="back-link" onClick={onBack}>← Volver a áreas</button><div className="welcome-copy"><span className="eyebrow">ACCESO SEGURO</span><h1>{info.title}</h1><p>{info.description}</p></div>
    {notice && <div className={`notice ${notice.type}`} role="alert"><span>!</span>{notice.text}</div>}
    <form className="login-form" onSubmit={onSubmit}>
      {role === "bases" && <Field label="Usuario"><input autoComplete="username" value={credentials.username} onChange={(e) => setCredentials((current) => ({ ...current, username: e.target.value }))} placeholder="basesysoluciones" required /></Field>}
      {role === "playeros" && <Field label="Código de playero"><input autoComplete="username" value={credentials.code} onChange={(e) => setCredentials((current) => ({ ...current, code: e.target.value }))} placeholder="Ingresá tu código" required /></Field>}
      <Field label="Contraseña"><input type="password" autoComplete="current-password" value={credentials.password} onChange={(e) => setCredentials((current) => ({ ...current, password: e.target.value }))} placeholder="Ingresá tu contraseña" required /></Field>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? "Verificando…" : "Ingresar"}<Icon name="arrow" /></button>
    </form><p className="login-footnote">YPF · San Cristóbal <span>•</span> Acceso exclusivo</p></section></main>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function StatCard({ label, value, tone, icon }: { label: string; value: number; tone: string; icon: "ticket" | "clock" | "check" }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} /></div><span>{label}</span><strong>{value}</strong><small>vales en el sistema</small></article>;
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
  const recent = [...vales].sort((a, b) => new Date(b.fecha_emision || 0).getTime() - new Date(a.fecha_emision || 0).getTime()).slice(0, 5);
  const litersByFuel = vales.reduce<Record<string, { liters: number; count: number; unquantified: number }>>((groups, vale) => {
    if (vale.estado !== "utilizado") return groups;
    const fuel = vale.tipo_combustible?.trim() || "Sin especificar";
    const current = groups[fuel] || { liters: 0, count: 0, unquantified: 0 };
    groups[fuel] = {
      liters: current.liters + Number(vale.litros_autorizados || 0),
      count: current.count + 1,
      unquantified: current.unquantified + (vale.litros_autorizados == null ? 1 : 0),
    };
    return groups;
  }, {});
  const fuelRows = Object.entries(litersByFuel).sort((a, b) => b[1].liters - a[1].liters);
  const formatLiters = (liters: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(liters);

  return <div className="dashboard-stack"><div className="stats-grid"><StatCard label="Total de vales" value={vales.length} tone="blue" icon="ticket"/><StatCard label="Disponibles" value={vales.filter((vale) => vale.estado === "disponible").length} tone="green" icon="check"/><StatCard label="Utilizados" value={vales.filter((vale) => vale.estado === "utilizado").length} tone="violet" icon="clock"/></div>
    <section className="content-card fuel-breakdown"><div className="section-heading"><div><h2>Litros cargados por combustible</h2><p>Totales de vales utilizados, agrupados por tipo de combustible.</p></div><span className="fuel-period">ACUMULADO</span></div>
      {fuelRows.length ? <div className="fuel-grid">{fuelRows.map(([fuel, summary]) => <article className="fuel-card" key={fuel}><span className="fuel-card-icon"><Icon name="fuel"/></span><div className="fuel-card-copy"><strong>{fuel}</strong><small>{summary.count} {summary.count === 1 ? "vale cargado" : "vales cargados"}{summary.unquantified > 0 ? ` · ${summary.unquantified} sin litros informados` : ""}</small></div><div className="fuel-card-total"><strong>{summary.liters > 0 ? formatLiters(summary.liters) : summary.unquantified > 0 ? "—" : "0"}</strong><small>litros informados</small></div></article>)}</div> : <EmptyState title="Todavía no hay litros cargados" description="Los totales aparecerán cuando se registren vales como utilizados."/>}
    </section>
    <section className="content-card recent-card"><div className="section-heading"><div><h2>Actividad reciente</h2><p>Últimos vales emitidos en el sistema.</p></div><button className="text-button" onClick={onOpenList}>Abrir historial <Icon name="arrow" /></button></div>{recent.length ? <div className="compact-list">{recent.map((vale, index) => <ValeRow key={`${vale.numero_vale}-${index}`} vale={vale} onClick={onOpenList} />)}</div> : <EmptyState title="Todavía no hay actividad" description="Los vales aparecerán acá cuando se registren." />}</section></div>;
}

function isLoadedVale(vale: Vale) {
  return vale.estado?.toLowerCase() === "utilizado" || Boolean(vale.playero) || Boolean(vale.fecha_carga);
}

function downloadLoadedValesExcel(vales: Vale[]) {
  const loadedVales = vales.filter(isLoadedVale).sort((a, b) => new Date(b.fecha_carga || 0).getTime() - new Date(a.fecha_carga || 0).getTime());
  const rows: (string | number)[][] = [
    ["Historial de vales cargados por playeros"],
    ["Generado el", new Date().toLocaleString("es-AR")],
    [],
    ["N\u00famero de vale", "Estado", "Tipo de combustible", "Litros autorizados", "Tanque lleno", "Patente", "Veh\u00edculo / modelo", "Conductor", "Playero", "Fecha de emisi\u00f3n", "Fecha de carga"],
    ...loadedVales.map((vale) => [
      vale.numero_vale ?? "",
      vale.estado || "",
      vale.tipo_combustible || "",
      vale.tanque_lleno ? "Tanque lleno" : vale.litros_autorizados ?? "",
      vale.tanque_lleno ? "S\u00ed" : "No",
      vale.patente || "",
      vale.vehiculo || "",
      vale.conductor || "",
      vale.playero || "",
      vale.fecha_emision ? displayDate(vale.fecha_emision) : "",
      vale.fecha_carga ? displayDate(vale.fecha_carga) : "",
    ]),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!cols"] = [{ wch: 17 }, { wch: 15 }, { wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 24 }, { wch: 26 }, { wch: 24 }, { wch: 22 }, { wch: 22 }];
  worksheet["!autofilter"] = { ref: "A4:K" + (4 + loadedVales.length) };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Vales cargados");
  const now = new Date();
  const dateStamp = String(now.getFullYear()) + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
  XLSX.writeFile(workbook, "vales_cargados_" + dateStamp + ".xlsx");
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
  return <div className="player-layout"><section className="content-card lookup-card"><div className="lookup-art"><div className="lookup-ring"><Icon name="ticket" /></div><span>YPF</span></div><div className="lookup-content"><span className="eyebrow">CONSULTA DE VALES</span><h2>Verificá un vale</h2><p>Ingresá el número que aparece en el comprobante para revisar sus datos antes de cargarlo.</p><form className="lookup-form" onSubmit={onSubmit}><Field label="Número de vale"><input value={valeNumber} onChange={(e) => setValeNumber(e.target.value)} placeholder="Ej. 008245" autoFocus required /></Field><button className="button button-primary" disabled={busy}>{busy ? "Consultando…" : "Consultar vale"}<Icon name="arrow" /></button></form></div></section>
    {result && <div className="overlay result-overlay"><section className="detail-modal result-modal" role="dialog" aria-modal="true" aria-labelledby="result-title"><div className="section-heading"><div><span className="eyebrow">RESULTADO DE LA CONSULTA</span><h2 id="result-title">Vale #{result.numero_vale || valeNumber}</h2></div><StatusBadge status={alreadyUsed ? "utilizado" : result.estado}/></div><div className="detail-grid"><Detail label="Combustible" value={result.tipo_combustible}/><Detail label="Litros autorizados" value={litersLabel(result)}/><Detail label="Patente" value={result.patente}/><Detail label="Vehículo" value={result.vehiculo}/><Detail label="Conductor" value={result.conductor}/>{alreadyUsed && <><Detail label="Cargado por" value={result.playero}/><Detail label="Fecha de carga" value={displayDate(result.fecha_carga)}/></>}</div><div className={`result-callout ${alreadyUsed ? "warning" : "good"}`}><span>{alreadyUsed ? "!" : "✓"}</span><div><strong>{alreadyUsed ? "Este vale ya fue utilizado" : "Vale disponible para cargar"}</strong><small>{alreadyUsed ? "No se puede volver a registrar esta operación." : "Verificá que los datos coincidan con el comprobante presentado."}</small></div></div><div className="form-actions">{canLoad && <button className="button button-primary" onClick={onLoad} disabled={busy}>{busy ? "Registrando…" : "Confirmar y cargar vale"}<Icon name="check" /></button>}<button className="button button-quiet" onClick={onReset}>{alreadyUsed ? "Cerrar" : "Nueva consulta"}</button></div></section></div>}
    <div className="tip-banner"><span>i</span><p>Antes de confirmar la carga, verificá la patente, el combustible y los litros autorizados.</p></div></div>;
}

function Detail({ label, value }: { label: string; value?: string | number }) {
  return <div className="detail-item"><small>{label}</small><strong>{value || "—"}</strong></div>;
}

function ValeDetail({ vale, onClose }: { vale: Vale; onClose: () => void }) {
  return <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div className="modal-heading"><div><span className="eyebrow">DETALLE DEL VALE</span><h2 id="detail-title">Vale #{vale.numero_vale || "—"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar detalle">×</button></div><div className="modal-status"><StatusBadge status={vale.estado}/><span>Emitido {displayDate(vale.fecha_emision)}</span></div><div className="detail-grid"><Detail label="Combustible" value={vale.tipo_combustible}/><Detail label="Litros autorizados" value={litersLabel(vale)}/><Detail label="Patente" value={vale.patente}/><Detail label="Vehículo" value={vale.vehiculo}/><Detail label="Conductor" value={vale.conductor}/><Detail label="Playero" value={vale.playero || "Pendiente de utilización"}/><Detail label="Fecha de carga" value={displayDate(vale.fecha_carga)}/></div><button className="button button-primary button-wide" onClick={onClose}>Volver al listado</button></section></div>;
}

function LoadValeConfirmation({ vale, fallbackNumber, busy, onCancel, onConfirm }: {
  vale: Vale;
  fallbackNumber: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const number = vale.numero_vale || fallbackNumber;
  return <div className="overlay" role="presentation"><section className="detail-modal load-confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="load-confirm-title">
    <div className="modal-heading"><div><span className="eyebrow">CONFIRMACIÓN DE CARGA</span><h2 id="load-confirm-title">Cargar vale N° {number}</h2></div></div>
    <p className="load-confirm-copy">Revisá estos datos antes de registrar la operación.</p>
    <div className="load-confirm-details">
      <Detail label="Combustible" value={vale.tipo_combustible}/>
      <Detail label="Litros autorizados" value={litersLabel(vale)}/>
      <Detail label="Patente" value={vale.patente}/>
      <Detail label="Vehículo" value={vale.vehiculo}/>
      <Detail label="Conductor" value={vale.conductor}/>
    </div>
    <div className="load-confirm-actions"><button className="button button-quiet" type="button" onClick={onCancel} disabled={busy}>Cancelar</button><button className="button button-primary" type="button" onClick={onConfirm} disabled={busy}>{busy ? "Cargando…" : "Cargar vale"}<Icon name="check"/></button></div>
  </section></div>;
}

function ConfirmationModal({ confirmation, onClose }: { confirmation: Confirmation; onClose: () => void }) {
  const failed = confirmation.kind === "error";
  return <div className="overlay confirmation-overlay" role="presentation"><section className={`confirmation-modal ${failed ? "failed" : ""}`} role="dialog" aria-modal="true" aria-labelledby="confirmation-title"><span className="confirmation-check">{failed ? "!" : <Icon name="check"/>}</span><span className="eyebrow">{failed ? "NO SE PUDO COMPLETAR" : "OPERACIÓN COMPLETADA"}</span><h2 id="confirmation-title">{confirmation.title}</h2><p>{confirmation.message}</p><div className="confirmation-detail">{confirmation.detail}</div><button className={`button ${failed ? "button-quiet" : "button-primary"} button-wide`} onClick={onClose}>{failed ? "Cerrar" : "Entendido"}</button></section></div>;
}




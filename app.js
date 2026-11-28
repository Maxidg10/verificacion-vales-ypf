(async function () {

// Conservá tus datos reales de Supabase
const SUPABASE_URL = "https://ddnlaoymckzsdemynrmn.supabase.co";
const SUPABASE_KEY = "sb_publishable_maBTx0wuO7jJzBHl0mxuVA_q41nkMSz";

if (!window.supabase) {
alert("No se pudo cargar Supabase");
return;
}

const cliente = window.supabase.createClient(
SUPABASE_URL,
SUPABASE_KEY
);

// ELEMENTOS DEL INGRESO
const modalLogin = document.getElementById("modalLoginOperario");
const selectorPerfiles = document.getElementById("selectorPerfiles");
const contenedorAplicacion = document.querySelector(".contenedor");
const btnPerfilPlayeros = document.getElementById("btnPerfilPlayeros");
const btnVolverInicioPlayeros = document.getElementById("btnVolverInicioPlayeros");
const btnPerfilBases = document.getElementById("btnPerfilBases");
const btnPerfilAdmin = document.getElementById("btnPerfilAdmin");
const modalLoginBases = document.getElementById("modalLoginBases");
const formLoginBases = document.getElementById("formLoginBases");
const usuarioBases = document.getElementById("usuarioBases");
const claveBases = document.getElementById("claveBases");
const btnVolverBases = document.getElementById("btnVolverBases");
const modalCambiarClave = document.getElementById("modalCambiarClave");

// VOLVER AL SELECTOR DE PERFILES DESDE LOGIN PLAYERO
btnVolverInicioPlayeros.onclick = function () {
    modalLogin.hidden = true;
    modalLogin.style.display = "none";

    contenedorAplicacion.style.display = "none";
    selectorPerfiles.hidden = false;

    formLoginOperario.reset();
    mensajeLoginOperario.textContent = "";
};

// ELEMENTOS DEL PANEL BASES Y SOLUCIONES
const panelBases = document.getElementById("panelBases");
const encabezadoSistema = document.querySelector(".encabezado");
const contenidoSistema = document.querySelector(".contenido");
const btnCerrarBases = document.getElementById("btnCerrarBases");
const btnNuevoValeBases = document.getElementById("btnNuevoValeBases");
const btnVerValesBases = document.getElementById("btnVerValesBases");
const btnVolverAccionesBases = document.getElementById("btnVolverAccionesBases");

// CONTADORES Y LISTADO DE VALES - BASES
const totalValesBases = document.getElementById("totalValesBases");
const valesDisponiblesBases = document.getElementById("valesDisponiblesBases");
const valesUtilizadosBases = document.getElementById("valesUtilizadosBases");
const listaValesBases = document.getElementById("listaValesBases");


// CAMPOS DEL FORMULARIO NUEVO VALE - BASES
const numeroValeBases = document.getElementById("numeroValeBases");
const combustibleValeBases = document.getElementById("combustibleValeBases");
const litrosValeBases = document.getElementById("litrosValeBases");
const patenteValeBases = document.getElementById("patenteValeBases");
const vehiculoValeBases = document.getElementById("vehiculoValeBases");
const conductorValeBases = document.getElementById("conductorValeBases");

const formularioNuevoValeBases = document.getElementById("formularioNuevoValeBases");
const btnCerrarModalValeBases = document.getElementById("btnCerrarModalValeBases");
const formNuevoValeBases = document.getElementById("formNuevoValeBases");
const btnCancelarValeBases = document.getElementById("btnCancelarValeBases");

const seccionValesBases = document.getElementById("seccionValesBases");
const mensajeValeBases = document.getElementById("mensajeValeBases");

const formLoginOperario = document.getElementById("formLoginOperario");
const codigoOperario = document.getElementById("codigoOperario");
const claveOperario = document.getElementById("claveOperario");
const mensajeLogin = document.getElementById("mensajeLoginOperario");


// CAMBIO DE CONTRASEÑA
const formCambiarClave = document.getElementById("formCambiarClave");
const nuevaClave = document.getElementById("nuevaClave");
const repetirClave = document.getElementById("repetirClave");
const mensajeCambio = modalCambiarClave.querySelector("#mensajeCambio");
console.log("BUSQUEDA DEL PARRAFO:", document.getElementById("mensajeCambio"));
console.log("FORMULARIO:", formCambiarClave);
console.log("HTML DEL MODAL:", modalCambiarClave.innerHTML);
console.log("PARRAFO DENTRO DEL MODAL:", modalCambiarClave.querySelector("#mensajeCambio"));


// PANTALLA PRINCIPAL
const formulario = document.getElementById("formulario");
const nombreOperario = document.getElementById("nombreOperario");
const btnCerrarSesionOperario = document.getElementById("btnCerrarSesionOperario");
const btnVolverInicioOperario = document.getElementById("btnVolverInicioOperario");

// CONSULTA DE VALES
const mensaje = document.getElementById("mensaje");
const modal = document.getElementById("modal");
const btnCargar = document.getElementById("btnCargar");
const codigoInput = document.getElementById("codigo");
const btnConsultar = document.getElementById("btnConsultar");

// ENCARGADOS
const panelEncargados = document.getElementById("panelEncargados");
const formLogin = document.getElementById("formLogin");
const claveEncargado = document.getElementById("claveEncargado");
const zonaHistorial = document.getElementById("zonaHistorial");
const buscarHistorial = document.getElementById("buscarHistorial");
const listaHistorial = document.getElementById("listaHistorial");
// CONTADORES DE ADMINISTRACIÓN
const contadorTotal = document.getElementById("contadorTotal");
const contadorDisponibles = document.getElementById("contadorDisponibles");
const contadorUtilizados = document.getElementById("contadorUtilizados");
const btnCerrarSesion = document.getElementById("btnCerrarSesion");
const btnVolverPrincipal = document.getElementById("btnVolverPrincipal");
const btnVolverInicioAdmin = document.getElementById("btnVolverInicioAdmin");
// DETALLE DEL VALE - ADMINISTRACIÓN
const modalDetalleVale = document.getElementById("modalDetalleVale");
const contenidoDetalleVale = document.getElementById("contenidoDetalleVale");
const btnCerrarDetalleVale = document.getElementById("btnCerrarDetalleVale");

const correoEncargado = "maxudiaz14@gmail.com";

let operarioActual = null;
let valePendiente = null;
let registrosHistorial = [];

// ACCESOS DESDE LA NUEVA PANTALLA PRINCIPAL
btnPerfilPlayeros.addEventListener("click", function () {
    selectorPerfiles.hidden = true;
    contenedorAplicacion.style.display = "block";

    // LIMPIAR VENTANA DE VALES
    modal.hidden = true;
    mensaje.textContent = "";
    btnCargar.hidden = true;
    btnCargar.disabled = false;
    valePendiente = null;
    formulario.reset();

    // MOSTRAR LOGIN
    modalLogin.hidden = false;
    modalLogin.style.display = "";
});


// ACCESO BASES Y SOLUCIONES
btnPerfilBases.addEventListener("click", function () {
    selectorPerfiles.hidden = true;
contenedorAplicacion.style.display = "none";

    modalLoginBases.hidden = false;
    modalLoginBases.style.display = "";
});
btnVolverBases.addEventListener("click", function () {
    modalLoginBases.hidden = true;
    formLoginBases.reset();
    selectorPerfiles.hidden = false;
});

formLoginBases.addEventListener("submit", async function (event) {
    event.preventDefault();

    const usuario = usuarioBases.value.trim();
    const password = claveBases.value;

    const btnIngresar = formLoginBases.querySelector("button[type='submit']");

    btnIngresar.disabled = true;
    btnIngresar.textContent = "Ingresando...";

    try {
        // VALIDAR NOMBRE DE USUARIO
        if (usuario.toLowerCase() !== "basesysoluciones") {
            alert("Usuario incorrecto.");
            return;
        }

        // CORRESPONDENCIA CON EL EMAIL DE SUPABASE
        const email = "maxudiaz14+basesysoluciones@gmail.com";

        // AUTENTICACIÓN REAL CON SUPABASE
        const { data, error } = await cliente.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        // INGRESO EXITOSO
        modalLoginBases.hidden = true;
        selectorPerfiles.hidden = true;
        contenedorAplicacion.hidden = true;

        panelBases.hidden = false;
        cargarValesBases();

        encabezadoSistema.style.display = "none";
        document.getElementById("modal").hidden = true;
        contenidoSistema.style.display = "none";

        formLoginBases.reset();

    } catch (error) {
        console.error("Error de ingreso Bases:", error);

        alert("Contraseña incorrecta. Verificá los datos e intentá nuevamente.");

    } finally {
        // RESTABLECER BOTÓN SIEMPRE
        btnIngresar.disabled = false;
        btnIngresar.textContent = "Ingresar";
    }
});
// ==========================================
// FUNCIONES DEL PANEL BASES Y SOLUCIONES
// ==========================================

// ABRIR FORMULARIO NUEVO VALE
// ABRIR MODAL NUEVO VALE
btnNuevoValeBases.addEventListener("click", function () {
    seccionValesBases.hidden = true;
    formularioNuevoValeBases.hidden = false;
    formNuevoValeBases.reset();
    mensajeValeBases.textContent = "";

    formularioNuevoValeBases.showModal();
});

function cerrarFormularioValeBases() {
    if (formularioNuevoValeBases.open) formularioNuevoValeBases.close();
    formularioNuevoValeBases.hidden = true;
}


// CANCELAR REGISTRO DEL VALE
btnCancelarValeBases.addEventListener("click", function () {
    cerrarFormularioValeBases();
    formNuevoValeBases.reset();
    mensajeValeBases.textContent = "";
});
// CERRAR MODAL CON LA X
btnCerrarModalValeBases.addEventListener("click", function () {
    cerrarFormularioValeBases();
    formNuevoValeBases.reset();
    mensajeValeBases.textContent = "";
}); 

// REGISTRAR NUEVO VALE EN SUPABASE
formNuevoValeBases.addEventListener("submit", async function (event) {
    event.preventDefault();

    mensajeValeBases.textContent = "Registrando vale...";
    mensajeValeBases.style.color = "#0861a7";

    const numero = numeroValeBases.value.trim().toUpperCase();

    const datosVale = {
        numero_vale: numero,
        tipo_combustible: combustibleValeBases.value,
        litros_autorizados: Number(litrosValeBases.value),
        patente: patenteValeBases.value.trim().toUpperCase(),
        vehiculo: vehiculoValeBases.value.trim(),
        conductor: conductorValeBases.value.trim(),
        estado: "disponible",
        fecha_emision: new Date().toISOString()
    };

    try {
      const { error } = await cliente
    .from("vales")
    .insert([datosVale]);

        if (error) throw error;

        mensajeValeBases.textContent = "¡Vale registrado correctamente!";
        mensajeValeBases.style.color = "green";

await cargarValesBases();

        setTimeout(() => {
            cerrarFormularioValeBases();
            formNuevoValeBases.reset();
            mensajeValeBases.textContent = "";
        }, 1200);

    } catch (error) {
        console.error("Error al registrar vale:", error);

        if (error.code === "23505") {
            mensajeValeBases.textContent = "Ese número de vale ya existe.";
        } else {
            mensajeValeBases.textContent = "Error al registrar el vale. Revisá los datos e intentá nuevamente.";
        }

        mensajeValeBases.style.color = "red";
    }
});
// VER VALES REGISTRADOS
btnVerValesBases.addEventListener("click", async function () {
    cerrarFormularioValeBases();
    seccionValesBases.hidden = false;

    await cargarValesBases();
});

btnVolverAccionesBases.addEventListener("click", function () {
    seccionValesBases.hidden = true;
});


// CARGAR VALES Y ACTUALIZAR CONTADORES - BASES
async function cargarValesBases() {

    const { data, error } = await cliente.rpc("bases_listar_vales");

    if (error) {
        console.error("Error al cargar vales de Bases:", error);
        return;
    }

    const vales = data || [];

    const total = vales.length;
    const disponibles = vales.filter(v => v.estado === "disponible").length;
    const utilizados = vales.filter(v => v.estado === "utilizado").length;

    totalValesBases.textContent = total;
    valesDisponiblesBases.textContent = disponibles;
    valesUtilizadosBases.textContent = utilizados;

    // MOSTRAR VALES EN EL HISTORIAL
    listaValesBases.innerHTML = "";

    vales.forEach(vale => {

        const tarjeta = document.createElement("div");
        tarjeta.className = "bases-vale-card";

        tarjeta.innerHTML = `
            <div class="bases-vale-header">
                <strong>Vale ${vale.numero_vale}</strong>
                <span class="bases-vale-estado ${vale.estado}">
                    ${vale.estado.toUpperCase()}
                </span>
            </div>

            <div class="bases-vale-info">
                <p><strong>Combustible:</strong> ${vale.tipo_combustible || "-"}</p>
                <p><strong>Litros:</strong> ${vale.litros_autorizados || "-"}</p>
                <p><strong>Patente:</strong> ${vale.patente || "-"}</p>
                <p><strong>Vehículo:</strong> ${vale.vehiculo || "-"}</p>
                <p><strong>Conductor:</strong> ${vale.conductor || "-"}</p>
                <p><strong>Playero:</strong> ${vale.playero || "-"}</p>
            </div>
        `;

        listaValesBases.appendChild(tarjeta);
    });
}


// CERRAR SESIÓN BASES
btnCerrarBases.addEventListener("click", async function () {
    await cliente.auth.signOut();
    panelBases.hidden = true;
    cerrarFormularioValeBases();
    seccionValesBases.hidden = true;

    modalLoginBases.hidden = true;
    modalLoginBases.style.display = "none";

    contenedorAplicacion.style.display = "none";
    selectorPerfiles.hidden = false;

    encabezadoSistema.style.display = "";
    contenidoSistema.style.display = "";

    formLoginBases.reset();
    formNuevoValeBases.reset();
    mensajeValeBases.textContent = "";
});

// ACCESO A ADMINISTRACIÓN YPF
btnPerfilAdmin.addEventListener("click", async function () {
    await cliente.auth.signOut();

    operarioActual = null;
    formulario.hidden = true;
    modalLogin.hidden = true;
    modalLogin.style.display = "none";

    selectorPerfiles.hidden = true;
    contenedorAplicacion.style.display = "block";
    panelEncargados.hidden = false;
});

// MOSTRAR PANTALLA DEL PLAYERO
function mostrarPantallaOperario(operario) {
operarioActual = operario;

modalLogin.hidden = true;
console.log("modal de ingreso oculto:", modalLogin.hidden);
modalCambiarClave.hidden = true;
formCambiarClave.hidden = true;

formulario.hidden = false;

nombreOperario.textContent = "PLAYERO: " + operario.nombre;

codigoInput.focus();
}


// CERRAR SESIÓN DEL PLAYERO
btnCerrarSesionOperario.addEventListener("click", async function () {
await cliente.auth.signOut();

operarioActual = null;
valePendiente = null;

formulario.hidden = true;
formCambiarClave.hidden = true;
modalLogin.hidden = false;

formLoginOperario.reset();
formCambiarClave.reset();
mensajeLogin.textContent = "";
codigoInput.value = "";
});

btnVolverInicioOperario.addEventListener("click", async function () {
await cliente.auth.signOut();
operarioActual = null;
valePendiente = null;
modal.hidden = true;
btnCargar.hidden = true;
formulario.reset();
formLoginOperario.reset();
formCambiarClave.reset();
formulario.hidden = true;
modalLogin.hidden = true;
selectorPerfiles.hidden = false;
});

// INGRESO DEL PLAYERO
formLoginOperario.addEventListener("submit", async function (event) {
event.preventDefault();

const codigo = codigoOperario.value.trim();
const clave = claveOperario.value;

mensajeLogin.textContent = "Verificando ingreso...";

const boton = document.getElementById("btnIngresarOperario");
boton.disabled = true;

try {
const busqueda = await cliente.rpc("correo_login_operario", {
p_codigo: codigo
});

if (busqueda.error) throw busqueda.error;

if (!busqueda.data) {
throw new Error("Código de playero no autorizado.");
}

const ingreso = await cliente.auth.signInWithPassword({
email: busqueda.data,
password: clave
});

if (ingreso.error) throw ingreso.error;

const resultado = await cliente.rpc("mi_operario");

if (resultado.error) throw resultado.error;

if (resultado.data.debe_cambiar_clave) {

modalLogin.hidden = true;
modalCambiarClave.hidden = false;
formCambiarClave.reset();

mensajeCambio.textContent ="";


} else {

modalLogin.hidden = true;
modalCambiarClave.hidden = true;

mostrarPantallaOperario(resultado.data);
}


} catch (error) {
console.error(error);
mensajeLogin.textContent =
error.message || "No se pudo iniciar sesión.";
} finally {
boton.disabled = false;
}
});

// CAMBIAR CONTRASEÑA
formCambiarClave.addEventListener("submit", async function (event) {
event.preventDefault();

const clave1 = nuevaClave.value;
const clave2 = repetirClave.value;

if (clave1.length < 8) {
mensajeCambio.textContent =
"La contraseña debe tener al menos 8 caracteres.";
return;
}

if (clave1 !== clave2) {
mensajeCambio.textContent =
"Las contraseñas no coinciden.";
return;
}
console.log("mensajeCambio:", mensajeCambio);
console.log("nuevaClave:", nuevaClave);
console.log("repetirClave:", repetirClave);
mensajeCambio.textContent = "Guardando contraseña...";

try {
const cambio = await cliente.auth.updateUser({
password: clave1
});

if (cambio.error) throw cambio.error;

const resultado = await cliente.rpc("mi_operario");

if (resultado.error) throw resultado.error;

if (resultado.data.debe_cambiar_clave) {
throw new Error(
"No se pudo confirmar el cambio. Contactá al encargado."
);
}

formCambiarClave.reset();
mostrarPantallaOperario(resultado.data);

} catch (error) {
console.error(error);
mensajeCambio.textContent =
error.message || "No se pudo cambiar la contraseña.";
}
});

// CONSULTAR VALE
formulario.addEventListener("submit", async function (event) {
    event.preventDefault();

    const codigo = codigoInput.value.trim().toUpperCase();

    valePendiente = null;
    btnCargar.hidden = true;
    btnConsultar.disabled = true;

    try {
        const resultado = await cliente.rpc("consultar_vale", {
            p_numero_vale: codigo
        });

        if (resultado.error) throw resultado.error;

        if (resultado.data.utilizado) {
            const fecha = resultado.data.fecha_carga
                ? new Date(resultado.data.fecha_carga).toLocaleString("es-AR")
                : "No disponible";

            mensaje.innerHTML = `
                <div class="vale-tarjeta">
                    <div class="vale-encabezado">
                        <span>VERIFICACIÓN DE VALE</span>
                        <div class="vale-estado utilizado">YA UTILIZADO</div>
                    </div>

                    <div class="vale-numero">
                        <small>NÚMERO DE VALE</small>
                        <strong id="datoNumero"></strong>
                    </div>

                    <div class="vale-datos">
                        <div class="vale-dato">
                            <small>CARGADO POR</small>
                            <strong id="datoPlayero"></strong>
                        </div>
                        <div class="vale-dato">
                            <small>FECHA Y HORA</small>
                            <strong id="datoFecha"></strong>
                        </div>
                    </div>

                    <p class="vale-aviso">Este vale ya fue utilizado. No se puede volver a cargar.</p>
                </div>
            `;

            document.getElementById("datoNumero").textContent = codigo;
            document.getElementById("datoPlayero").textContent =
                resultado.data.playero || "No disponible";
            document.getElementById("datoFecha").textContent = fecha;

        } else {
            valePendiente = {
                codigo: codigo,
                playero: operarioActual.nombre
            };

            mensaje.innerHTML = `
    <div class="vale-tarjeta">
        <div class="vale-encabezado">
            <span>VERIFICACIÓN DE VALE</span>
            <div class="vale-estado disponible">DISPONIBLE</div>
        </div>

        <div class="vale-numero">
            <small>NÚMERO DE VALE</small>
            <strong id="datoNumero"></strong>
        </div>

        <div class="vale-seccion-titulo">DATOS DEL VALE</div>

        <div class="vale-datos">
            <div class="vale-dato">
                <small>COMBUSTIBLE</small>
                <strong id="datoCombustible"></strong>
            </div>

            <div class="vale-dato">
                <small>LITROS</small>
                <strong id="datoLitros"></strong>
            </div>

            <div class="vale-dato">
                <small>PATENTE</small>
                <strong id="datoPatente"></strong>
            </div>

            <div class="vale-dato">
                <small>VEHÍCULO</small>
                <strong id="datoVehiculo"></strong>
            </div>

            <div class="vale-dato">
                <small>CONDUCTOR</small>
                <strong id="datoConductor"></strong>
            </div>

            <div class="vale-dato">
                <small>PLAYERO</small>
                <strong id="datoPlayero"></strong>
            </div>
        </div>

        <p class="vale-aviso">
            Verificá que los datos coincidan con el vale presentado por el chofer.
        </p>
    </div>
`;

            document.getElementById("datoNumero").textContent =
                resultado.data.numero_vale || codigo;
            document.getElementById("datoCombustible").textContent =
                resultado.data.tipo_combustible || "No especificado";
            document.getElementById("datoLitros").textContent =
                resultado.data.litros_autorizados ?? "No especificado";
            document.getElementById("datoPatente").textContent =
                resultado.data.patente || "No especificada";
            document.getElementById("datoVehiculo").textContent =
                resultado.data.vehiculo || "No especificado";
            document.getElementById("datoConductor").textContent =
                resultado.data.conductor || "No especificado";
            document.getElementById("datoPlayero").textContent =
                operarioActual.nombre;

            btnCargar.hidden = false;
        }

        modal.hidden = false;

    } catch (error) {
        console.error(error);
        mensaje.textContent = "Error al consultar: " + error.message;
        mensaje.style.color = "#c62828";
        modal.hidden = false;

    } finally {
        btnConsultar.disabled = false;
    }
});
// CARGAR VALE
btnCargar.addEventListener("click", async function () {
    if (!valePendiente || !operarioActual) return;

    btnCargar.disabled = true;
    mensaje.textContent = "Cargando vale...";
    mensaje.style.color = "#263746";

    try {
        const resultado = await cliente.rpc("cargar_vale", {
            p_numero_vale: valePendiente.codigo,
            p_playero: operarioActual.nombre
        });

        if (resultado.error) throw resultado.error;

if (resultado.data.exito) {
    mensaje.innerHTML = `
        <div class="vale-exito">
            <div class="vale-exito-icono">✓</div>
            <h2>VALE CARGADO CORRECTAMENTE</h2>
            <span class="vale-exito-subtitulo">OPERACIÓN REGISTRADA</span>

            <div class="vale-exito-datos">
                <small>NÚMERO DE VALE</small>
                <strong id="exitoNumero"></strong>

                <div class="vale-exito-separador"></div>

                <small>PLAYERO RESPONSABLE</small>
                <strong id="exitoPlayero"></strong>
            </div>

            <p>La operación se registró correctamente en el sistema.</p>
        </div>
    `;

    document.getElementById("exitoNumero").textContent =
        resultado.data.numero_vale;
    document.getElementById("exitoPlayero").textContent =
        resultado.data.playero;
        } else {
            const fecha = resultado.data.fecha_carga
                ? new Date(resultado.data.fecha_carga).toLocaleString("es-AR")
                : "";

            mensaje.textContent =
                "VALE YA UTILIZADO\n\n" +
                "Cargado por: " +
                (resultado.data.playero || "Otro playero") +
                (fecha ? "\nFecha y hora: " + fecha : "");

            mensaje.style.color = "#c62828";
        }

        valePendiente = null;
        btnCargar.hidden = true;

    } catch (error) {
        console.error(error);
        mensaje.textContent = "Error al cargar: " + error.message;
        mensaje.style.color = "#c62828";

    } finally {
        btnCargar.disabled = false;
    }
});


// INGRESO DEL ENCARGADO
formLogin.addEventListener("submit", async function (event) {
event.preventDefault();

await cliente.auth.signOut();

const { error } = await cliente.auth.signInWithPassword({
email: correoEncargado,
password: claveEncargado.value
});

if (error) {
alert("Contraseña incorrecta o error al ingresar.");
return;
}

claveEncargado.value = "";
await cargarHistorial();
});

// CARGAR HISTORIAL
async function cargarHistorial() {
const { data, error } = await cliente.rpc("historial_vales_completo");

if (error) {
alert("No se pudo cargar el historial: " + error.message);
return;
}

registrosHistorial = data || [];
// ACTUALIZAR CONTADORES
contadorTotal.textContent = registrosHistorial.length;

contadorDisponibles.textContent = registrosHistorial.filter(function (vale) {
    return vale.estado === "disponible";
}).length;

contadorUtilizados.textContent = registrosHistorial.filter(function (vale) {
    return vale.estado === "utilizado";
}).length;

zonaHistorial.hidden = false;
formLogin.hidden = true;

mostrarHistorial(registrosHistorial);
}


// MOSTRAR HISTORIAL EN CUPONES
function mostrarHistorial(registros) {
    listaHistorial.innerHTML = "";

    if (registros.length === 0) {
        listaHistorial.textContent = "No hay vales registrados.";
        return;
    }

    registros.forEach(function (vale) {
        const tarjeta = document.createElement("button");
        tarjeta.type = "button";
        tarjeta.className = "admin-cupon";

        const estado = vale.estado || "disponible";

        tarjeta.innerHTML = `
            <div class="admin-cupon-superior">
                <strong>VALE N.º ${vale.numero_vale || "-"}</strong>
                <span class="admin-estado ${estado}">
                    ${estado.toUpperCase()}
                </span>
            </div>
            <div class="admin-cupon-inferior">
                <span>Playero: ${vale.playero || "Pendiente de carga"}</span>
                <span>Combustible: ${vale.tipo_combustible || "-"}</span>
                <strong>VER DETALLES →</strong>
            </div>
        `;

        tarjeta.addEventListener("click", function () {
            const fecha = vale.fecha_carga
                ? new Date(vale.fecha_carga).toLocaleString("es-AR")
                : "Todavía no utilizado";

            contenidoDetalleVale.innerHTML = `
                <p><strong>Número de vale:</strong> ${vale.numero_vale || "-"}</p>
                <p><strong>Estado:</strong> ${estado.toUpperCase()}</p>
                <p><strong>Combustible:</strong> ${vale.tipo_combustible || "-"}</p>
                <p><strong>Litros autorizados:</strong> ${vale.litros_autorizados ?? "-"}</p>
                <p><strong>Patente:</strong> ${vale.patente || "-"}</p>
                <p><strong>Vehículo:</strong> ${vale.vehiculo || "-"}</p>
                <p><strong>Conductor:</strong> ${vale.conductor || "-"}</p>
                <p><strong>Playero:</strong> ${vale.playero || "Pendiente de utilización"}</p>
                <p><strong>Fecha de emisión:</strong> ${
                    vale.fecha_emision
                    ? new Date(vale.fecha_emision).toLocaleString("es-AR")
                    : "-"
                }</p>
                <p><strong>Fecha de carga:</strong> ${fecha}</p>
            `;

            modalDetalleVale.hidden = false;
        });

        listaHistorial.appendChild(tarjeta);
    });
}


// BUSCAR EN EL HISTORIAL
buscarHistorial.addEventListener("input", function () {

    const busqueda = buscarHistorial.value
        .toLowerCase()
        .trim();

    const filtrados = registrosHistorial.filter(function (vale) {

        const numero = String(vale.numero_vale || "").toLowerCase();
        const playero = String(vale.playero || "").toLowerCase();

        return numero.includes(busqueda) || playero.includes(busqueda);
    });

    mostrarHistorial(filtrados);
});
// CERRAR DETALLE Y VOLVER AL HISTORIAL
btnCerrarDetalleVale.addEventListener("click", function () {
    modalDetalleVale.hidden = true;
    contenidoDetalleVale.innerHTML = "";
});

// CERRAR SESIÓN DE ENCARGADO
btnCerrarSesion.addEventListener("click", async function () {
await cliente.auth.signOut();

registrosHistorial = [];
listaHistorial.textContent = "";
buscarHistorial.value = "";

zonaHistorial.hidden = true;
formLogin.hidden = false;
});

// VOLVER A LA PANTALLA PRINCIPAL
btnVolverPrincipal.addEventListener("click", async function () {
await cliente.auth.signOut();

panelEncargados.hidden = true;
contenedorAplicacion.style.display = "none";
selectorPerfiles.hidden = false;
modalLogin.hidden = true;
modalLogin.style.display = "";
zonaHistorial.hidden = true;
formLogin.hidden = false;

formLoginOperario.reset();
claveEncargado.value = "";
buscarHistorial.value = "";
listaHistorial.textContent = "";
registrosHistorial = [];
});

btnVolverInicioAdmin.addEventListener("click", async function () {
await cliente.auth.signOut();
panelEncargados.hidden = true;
modalDetalleVale.hidden = true;
zonaHistorial.hidden = true;
formLogin.hidden = false;
claveEncargado.value = "";
buscarHistorial.value = "";
listaHistorial.innerHTML = "";
registrosHistorial = [];
selectorPerfiles.hidden = false;
contenedorAplicacion.style.display = "none";
});

})();


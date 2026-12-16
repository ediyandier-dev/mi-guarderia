/* Arranque, inicio de sesión, navegación y contexto compartido entre pantallas. */
import { $, esc, icono, aplicarMarca, logoHTML, toast, CFG, modal } from "./ui.js";
import { db } from "./data.js";
import { registrarSW, notificarLocal } from "./push.js";
import { limpiarCache } from "./comun.js";

// Contexto común: niños visibles, clases y el niño seleccionado (familias con varios hijos)
export const ctx = {
  ninos: [],
  clases: [],
  ninoSel: null,
  get nino() { return this.ninos.find((n) => n.id === this.ninoSel) || this.ninos[0] || null; },
  nombreNino(id) { const n = this.ninos.find((x) => x.id === id); return n ? n.nombre : ""; },
};

const RUTAS_FAMILIA = [
  { id: "inicio", t: "Inicio", i: "inicio" },
  { id: "avisos", t: "Avisos", i: "avisos" },
  { id: "calendario", t: "Calendario", i: "calendario" },
  { id: "peque", t: "Mi peque", i: "peque" },
  { id: "mas", t: "Más", i: "mas2" },
];
const RUTAS_STAFF = [
  { id: "inicio", t: "Inicio", i: "inicio" },
  { id: "avisos", t: "Avisos", i: "avisos" },
  { id: "calendario", t: "Calendario", i: "calendario" },
  { id: "clase", t: "Clase", i: "clase" },
  { id: "mas", t: "Más", i: "mas2" },
];

// Cada pantalla se carga solo cuando se abre
const VISTAS = {
  inicio: () => import("./views/inicio.js"),
  avisos: () => import("./views/avisos.js"),
  calendario: () => import("./views/calendario.js"),
  peque: () => import("./views/peque.js"),
  clase: () => import("./views/clase.js"),
  mas: () => import("./views/mas.js"),
  gestion: () => import("./views/gestion.js"),
};

let renderId = 0;
let pendienteRefresco = false;

function rutaActual() {
  const h = location.hash.replace(/^#\/?/, "");
  const [vista, ...resto] = h.split("/");
  return { vista: vista || "inicio", sub: resto.join("/") };
}
export function ir(ruta) { location.hash = "#/" + ruta; }

async function cargarContexto() {
  ctx.clases = await db.select("clases", {}, { orden: "nombre" });
  ctx.ninos = (await db.select("ninos", {}, { orden: "nombre" })).filter((n) => n.activo !== false);
  const guardado = localStorage.getItem("mg-nino-sel");
  ctx.ninoSel = ctx.ninos.some((n) => n.id === guardado) ? guardado : ctx.ninos[0]?.id || null;
}

function cabecera() {
  const u = db.usuario;
  const selector = !db.esStaff() && ctx.ninos.length > 1
    ? `<select class="selector-nino" aria-label="Elegir niño">${ctx.ninos.map((n) => `<option value="${n.id}" ${n.id === ctx.ninoSel ? "selected" : ""}>${esc(n.nombre)}</option>`).join("")}</select>`
    : "";
  const sub = db.esStaff()
    ? (u.rol === "direccion" ? "Dirección" : "Profesora") + " · " + esc(u.nombre.split(" ")[0])
    : ctx.nino ? "Familia de " + esc(ctx.nino.nombre) : esc(u.nombre);
  return `${db.demo ? `<div class="banner-demo">MODO DEMO · datos de ejemplo · <button data-salir-demo>cambiar de usuario</button></div>` : ""}
  <header class="cabecera">${logoHTML()}<div class="titulo"><b>${esc(CFG.NOMBRE || "Guardería")}</b><small>${sub}</small></div>${selector}</header>`;
}

function nav(activa) {
  const rutas = db.esStaff() ? RUTAS_STAFF : RUTAS_FAMILIA;
  return `<nav class="nav" aria-label="Menú principal">${rutas.map((r) =>
    `<a href="#/${r.id}" class="${r.id === activa ? "activo" : ""}" ${r.id === activa ? 'aria-current="page"' : ""} data-nav="${r.id}">${icono(r.i)}<span>${r.t}</span></a>`).join("")}</nav>`;
}

// Pinta la pantalla actual
export async function pintar() {
  const id = ++renderId;
  const { vista, sub } = rutaActual();
  const nombre = VISTAS[vista] ? vista : "inicio";
  const app = $("#app");
  const activa = nombre === "gestion" ? "mas" : nombre;
  app.innerHTML = `${cabecera()}<main class="vista" id="vista"><div class="splash" style="min-height:40vh"><div class="spinner"></div></div></main>${nav(activa)}`;
  enlazarCabecera();
  try {
    const mod = await VISTAS[nombre]();
    if (id !== renderId) return;
    const main = $("#vista");
    await mod.default(main, sub);
    if (id !== renderId) return;
    actualizarPuntosNav();
  } catch (e) {
    console.error(e);
    if (id === renderId) $("#vista").innerHTML = `<div class="tarjeta"><p class="error">No se ha podido cargar: ${esc(e.message)}</p><button class="btn" onclick="location.reload()">Reintentar</button></div>`;
  }
  window.scrollTo(0, 0);
}

function enlazarCabecera() {
  const sel = $(".selector-nino");
  if (sel) sel.onchange = () => { ctx.ninoSel = sel.value; localStorage.setItem("mg-nino-sel", sel.value); pintar(); };
  const sd = $("[data-salir-demo]");
  if (sd) sd.onclick = async () => { await db.salir(); location.hash = ""; arrancar(); };
}

// Punto rojo en «Avisos» si hay avisos sin leer (familias)
async function actualizarPuntosNav() {
  if (db.esStaff()) return;
  try {
    const [avisos, leidos] = await Promise.all([db.select("avisos"), db.select("lecturas_avisos", { usuario_id: db.usuario.id })]);
    const set = new Set(leidos.map((l) => l.aviso_id));
    const sinLeer = avisos.filter((a) => !set.has(a.id)).length;
    const a = document.querySelector('[data-nav="avisos"]');
    if (a && sinLeer) a.insertAdjacentHTML("beforeend", '<i class="punto" aria-label="Hay avisos sin leer"></i>');
  } catch (_) {}
}

// ---------- Pantalla de acceso ----------
function pantallaLogin(mensaje = "") {
  const app = $("#app");
  app.innerHTML = `<div class="login">
    ${logoHTML()}
    <h1>${esc(CFG.NOMBRE || "Guardería")}</h1>
    <p class="eslogan">${esc(CFG.ESLOGAN || "")}</p>
    <form id="f-login" class="tarjeta" novalidate>
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="username" inputmode="email" required>
      <label for="pass">Contraseña</label>
      <input id="pass" name="pass" type="password" autocomplete="current-password" required minlength="6">
      <p class="error" id="err">${esc(mensaje)}</p>
      <button class="btn bloque" type="submit">Entrar</button>
      <p style="text-align:center;margin:.9rem 0 0"><a href="#" id="olvido">He olvidado mi contraseña</a></p>
    </form>
    ${db.demo ? `<div class="demo-caja">
      <b>Prueba la demo con un toque</b>
      <p class="peq suave" style="margin:.3rem 0 .7rem">Datos de ejemplo guardados solo en este navegador. Abre otra pestaña con otro usuario para ver cómo llegan los avisos.</p>
      <div class="fila-btns">
        <button class="btn verde peq" data-demo="direccion@demo.es">Dirección</button>
        <button class="btn verde peq" data-demo="profe@demo.es">Profesora</button>
        <button class="btn sec peq" data-demo="familia.lucas@demo.es">Familia de Lucas</button>
        <button class="btn sec peq" data-demo="familia.martina@demo.es">Familia de Martina</button>
        <button class="btn sec peq" data-demo="familia.hugo@demo.es">Familia de Hugo</button>
      </div>
      <p class="peq suave" style="margin:.7rem 0 0">Contraseña de todas: <b>demo1234</b> · <a href="#" id="reset-demo">Reiniciar demo</a></p>
    </div>` : `<p class="peq suave" style="text-align:center;margin-top:1rem">¿No tienes cuenta? La guardería te envía la invitación a tu email.</p>`}
  </div>`;

  const f = $("#f-login");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = f.querySelector("button[type=submit]");
    btn.disabled = true; $("#err").textContent = "";
    try { await db.entrar(f.email.value.trim(), f.pass.value); await entrarApp(); }
    catch (err) { $("#err").textContent = err.message; btn.disabled = false; }
  };
  $("#olvido").onclick = async (e) => {
    e.preventDefault();
    const email = f.email.value.trim();
    if (!email) { $("#err").textContent = "Escribe tu email arriba y vuelve a pulsar aquí."; return; }
    try { await db.recuperar(email); toast(db.demo ? "En la demo la contraseña es demo1234" : "Te hemos enviado un email para crear una contraseña nueva"); }
    catch (err) { $("#err").textContent = err.message; }
  };
  app.querySelectorAll("[data-demo]").forEach((b) => (b.onclick = async () => {
    try { await db.entrar(b.dataset.demo, "demo1234"); await entrarApp(); } catch (err) { $("#err").textContent = err.message; }
  }));
  const rd = $("#reset-demo");
  if (rd) rd.onclick = (e) => { e.preventDefault(); db.reiniciarDemo(); location.reload(); };
}

// Pantalla para crear contraseña (llegando desde la invitación o «He olvidado mi contraseña»)
function pantallaNuevaPass() {
  const m = modal("Crea tu contraseña", `<form id="f-np"><p class="suave">Elige una contraseña de al menos 8 caracteres. La usarás para entrar en la app.</p>
    <label for="np1">Nueva contraseña</label><input id="np1" type="password" autocomplete="new-password" minlength="8" required>
    <label for="np2">Repítela</label><input id="np2" type="password" autocomplete="new-password" minlength="8" required>
    <p class="error" id="np-err"></p><button class="btn bloque">Guardar contraseña</button></form>`);
  m.el.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const a = m.el.querySelector("#np1").value, b = m.el.querySelector("#np2").value;
    if (a.length < 8) return (m.el.querySelector("#np-err").textContent = "Mínimo 8 caracteres.");
    if (a !== b) return (m.el.querySelector("#np-err").textContent = "Las contraseñas no coinciden.");
    try { await db.cambiarPass(a); m.cerrar(); toast("Contraseña guardada"); } catch (err) { m.el.querySelector("#np-err").textContent = err.message; }
  };
}

async function entrarApp() {
  limpiarCache();
  await cargarContexto();
  if (!location.hash) location.hash = "#/inicio";
  await pintar();
}

let enlazado = false;
function enlazarGlobal() {
  if (enlazado) return;
  enlazado = true;
  window.addEventListener("hashchange", () => { if (db.usuario) pintar(); });
  // Refresco en tiempo real sin interrumpir a quien está escribiendo
  db.alCambiar(async (ev) => {
    if (!db.usuario) return;
    if (ev && ev.tabla === "avisos" && !db.esStaff()) notificarLocal(CFG.NOMBRE || "Guardería", "Hay un aviso nuevo de la guardería", "#/avisos");
    if (ev && ev.tabla === "mensajes" && !db.esStaff()) notificarLocal(CFG.NOMBRE || "Guardería", "Tienes un mensaje nuevo de la profesora", "#/mas/mensajes");
    if (ocupado()) { pendienteRefresco = true; return; }
    await cargarContexto();
    pintar();
  });
  const reintentar = () => setTimeout(async () => {
    if (pendienteRefresco && db.usuario && !ocupado()) { pendienteRefresco = false; await cargarContexto(); pintar(); }
  }, 300);
  document.addEventListener("focusout", reintentar);
  document.addEventListener("click", reintentar);
}
const ocupado = () => !!document.querySelector(".velo") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");

async function arrancar() {
  aplicarMarca();
  enlazarGlobal();
  const vieneDeEmail = /type=(invite|recovery|signup)/.test(location.hash);
  try {
    const u = await db.iniciar();
    if (!u) return pantallaLogin();
    if (vieneDeEmail) history.replaceState(null, "", location.pathname + "#/inicio");
    await entrarApp();
    if (vieneDeEmail) pantallaNuevaPass();
  } catch (e) {
    pantallaLogin(e.message);
  }
}

registrarSW();
arrancar();

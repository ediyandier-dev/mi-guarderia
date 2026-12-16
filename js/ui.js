/* Utilidades de interfaz: plantillas, fechas, iconos, avisos y ventanas. */

export const CFG = window.APP_CONFIG || {};
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

// Escapa texto para meterlo en HTML sin riesgo (nunca pintamos HTML de usuarios sin esto)
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Fechas (siempre hora de España) ----------
const TZ = "Europe/Madrid";
export function hoyISO(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p; // AAAA-MM-DD
}
export function sumaDias(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return f.toISOString().slice(0, 10);
}
const fechaUTC = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
export function fechaLarga(iso) {
  return fechaUTC(iso).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}
export function fechaCorta(iso) {
  return fechaUTC(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}
export function mesAnio(iso) {
  return fechaUTC(iso).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
}
export function diaSemana(iso) { return fechaUTC(iso).getUTCDay(); } // 0 domingo
export function cuando(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const hoy = hoyISO(), dia = hoyISO(d);
  const h = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (dia === hoy) return "Hoy, " + h;
  if (dia === sumaDias(hoy, -1)) return "Ayer, " + h;
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: TZ }) + ", " + h;
}
export function horaAhora() {
  return new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: TZ, hour12: false });
}
export const hhmm = (t) => (t ? String(t).slice(0, 5) : "");
export function minutosEntre(a, b) {
  if (!a || !b) return 0;
  const [h1, m1] = a.split(":").map(Number), [h2, m2] = b.split(":").map(Number);
  return Math.max(0, h2 * 60 + m2 - (h1 * 60 + m1));
}
export function duracion(min) {
  if (!min) return "";
  const h = Math.floor(min / 60), m = min % 60;
  return (h ? h + " h " : "") + (m ? m + " min" : "");
}
export const euros = (n) => (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
export function edad(nac) {
  if (!nac) return "";
  const [y, m] = nac.split("-").map(Number);
  const [hy, hm] = hoyISO().split("-").map(Number);
  const meses = (hy - y) * 12 + (hm - m);
  if (meses < 24) return meses + " meses";
  const a = Math.floor(meses / 12);
  return a + " años" + (meses % 12 ? " y " + (meses % 12) + " m" : "");
}

// ---------- Iconos (SVG de trazo) ----------
const P = {
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  avisos: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 004 0"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  peque: '<circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/><path d="M10 7.5h.01M14 7.5h.01"/>',
  clase: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5"/><path d="M14 15.5c.6-.3 1.3-.5 2-.5 3 0 6 2 6 5"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  mas2: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  mas_: '<path d="M12 5v14M5 12h14"/>',
  mensaje: '<path d="M4 5h16v11H8l-4 4z"/>',
  firma: '<path d="M4 20c3-1 4-6 6-6s1 4 3 4 3-3 4-3 2 2 3 2"/><path d="M15 4l5 5-8 8H7v-5z"/>',
  euro: '<path d="M17 6a7 7 0 100 12"/><path d="M4 10h9M4 14h9"/>',
  doc: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  salud: '<path d="M12 21s-8-5-8-11a5 5 0 019-3 5 5 0 019 3c0 6-8 11-8 11z"/><path d="M12 9v6M9 12h6"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  gestion: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  foto: '<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  sig: '<path d="M9 5l7 7-7 7"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  descarga: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  salir: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  campana: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 004 0"/>',
  basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  lapiz: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  ojo: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  instalar: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 8v7M9 12l3 3 3-3"/>',
};
export function icono(nombre, extra = "") {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[nombre] || ""}</svg>`;
}

// ---------- Colores y avatar ----------
const COLORES_AVATAR = ["#E8775F", "#5BB5A2", "#7C8CE0", "#E5A93B", "#C774B5", "#4FA3D1", "#8DBF5A"];
export function avatar(nombre, size = 46) {
  const n = String(nombre || "?");
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const color = COLORES_AVATAR[h % COLORES_AVATAR.length];
  return `<span class="avatar" style="background:${color};width:${size}px;height:${size}px">${esc(n.trim().charAt(0).toUpperCase())}</span>`;
}
export function aplicarMarca() {
  const r = document.documentElement.style;
  if (/^#[0-9a-f]{6}$/i.test(CFG.COLOR_PRINCIPAL || "")) r.setProperty("--primario", CFG.COLOR_PRINCIPAL);
  if (/^#[0-9a-f]{6}$/i.test(CFG.COLOR_SECUNDARIO || "")) r.setProperty("--secundario", CFG.COLOR_SECUNDARIO);
  document.title = CFG.NOMBRE || "Guardería";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && CFG.COLOR_PRINCIPAL) meta.content = CFG.COLOR_PRINCIPAL;
}
export function logoHTML() {
  return CFG.LOGO
    ? `<span class="logo"><img src="${esc(CFG.LOGO)}" alt=""></span>`
    : `<span class="logo">${esc((CFG.NOMBRE || "G").trim().charAt(0).toUpperCase())}</span>`;
}

// ---------- Aviso flotante ----------
let toastT;
export function toast(msg, ms = 2600) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("ver");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("ver"), ms);
}

// ---------- Ventana tipo hoja ----------
export function modal(titulo, contenidoHTML, { onClose } = {}) {
  const root = $("#modal-root");
  const velo = document.createElement("div");
  velo.className = "velo";
  velo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="hoja-cab"><h2>${esc(titulo)}</h2><button class="btn-icono" data-cerrar aria-label="Cerrar">${icono("cerrar")}</button></div>
      <div class="hoja-cuerpo">${contenidoHTML}</div></div>`;
  const cerrar = () => { velo.remove(); document.body.style.overflow = ""; onClose && onClose(); };
  velo.addEventListener("click", (e) => { if (e.target === velo || e.target.closest("[data-cerrar]")) cerrar(); });
  root.appendChild(velo);
  document.body.style.overflow = "hidden";
  const primero = velo.querySelector(".hoja-cuerpo input, .hoja-cuerpo textarea, .hoja-cuerpo select");
  if (primero && window.matchMedia("(pointer:fine)").matches) primero.focus();
  return { el: velo.querySelector(".hoja-cuerpo"), cerrar };
}

export function confirmar(texto, { si = "Sí", no = "Cancelar", peligro = false } = {}) {
  return new Promise((res) => {
    const m = modal("¿Seguro?", `<p>${esc(texto)}</p>
      <div class="fila-btns" style="margin-top:1rem"><button class="btn borde" data-no>${esc(no)}</button>
      <button class="btn ${peligro ? "rojo" : ""}" data-si>${esc(si)}</button></div>`, { onClose: () => res(false) });
    m.el.querySelector("[data-no]").onclick = () => m.cerrar();
    m.el.querySelector("[data-si]").onclick = () => { res(true); m.cerrar(); };
  });
}

// Visor de fotos a pantalla completa
export function verFoto(url) {
  const v = document.createElement("div");
  v.className = "visor";
  v.innerHTML = `<div class="barra"><button data-c>${"Cerrar"}</button><a href="${esc(url)}" download="foto.jpg">Descargar</a></div><img src="${esc(url)}" alt="Foto">`;
  v.querySelector("[data-c]").onclick = () => v.remove();
  document.body.appendChild(v);
}

// Reduce una foto antes de subirla (ahorra datos y espacio, y elimina los datos GPS de la cámara)
export function comprimirImagen(file, max = 1280, calidad = 0.78) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo procesar la imagen"))), "image/jpeg", calidad);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Archivo de imagen no válido")); };
    img.src = url;
  });
}

// Lee los valores de un formulario como objeto
export function datosForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === "checkbox") o[el.name] = el.checked;
    else if (el.type === "file") continue;
    else o[el.name] = el.value.trim();
  }
  return o;
}

// Segmentos (botones de opción) -> devuelve función para leer el valor
export function activarSegmento(cont, inicial, onChange) {
  let valor = inicial;
  cont.querySelectorAll("button[data-v]").forEach((b) => {
    if (b.dataset.v === valor) b.classList.add("sel");
    b.type = "button";
    b.onclick = () => {
      valor = b.dataset.v === valor && cont.dataset.toggle ? "" : b.dataset.v;
      cont.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x.dataset.v === valor));
      onChange && onChange(valor);
    };
  });
  return () => valor;
}

export function vacio(emoji, texto) {
  return `<div class="vacio"><span class="em">${emoji}</span>${esc(texto)}</div>`;
}

// Atajos de etiquetas
export const TIPOS_EVENTO = {
  cierre: { t: "Cerrado", c: "rojo", color: "#D64545", e: "🔒" },
  festivo: { t: "Festivo", c: "rojo", color: "#D64545", e: "🎉" },
  horario_especial: { t: "Horario especial", c: "ambar", color: "#E5A93B", e: "⏰" },
  servicios_minimos: { t: "Servicios mínimos", c: "morado", color: "#8A63D2", e: "👩‍🍼" },
  evento: { t: "Evento", c: "azul", color: "#4C7BD9", e: "📌" },
};
export const ANIMOS = {
  feliz: { e: "😄", t: "Feliz" },
  tranquilo: { e: "🙂", t: "Tranquilo" },
  cansado: { e: "😴", t: "Cansado" },
  inquieto: { e: "😣", t: "Inquieto" },
  triste: { e: "😢", t: "Triste" },
};
export const PANAL = { pipi: "💧 Pipí", caca: "💩 Caca", ambos: "💧💩 Pipí y caca", seco: "✨ Seco" };
export const MERIENDA = {
  toda: { t: "Toda", e: "🟢", c: "verde" },
  mitad: { t: "La mitad", e: "🟡", c: "ambar" },
  poco: { t: "Apenas la probó", e: "🟠", c: "rojo" },
  nada: { t: "No quiso", e: "⚪", c: "" },
};
export const TIPOS_AUT = {
  recogida: { t: "Recogida por otra persona", e: "🚸" },
  excursion: { t: "Excursión", e: "🚌" },
  imagen: { t: "Uso de fotos", e: "📷" },
  medicacion: { t: "Medicación", e: "💊" },
};

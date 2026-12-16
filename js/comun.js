/* Piezas compartidas entre pantallas. */
import { db } from "./data.js";
import { esc, icono, TIPOS_EVENTO, verFoto, cuando, fechaCorta, CFG } from "./ui.js";

// Nombres de autores (profesoras / dirección)
let cacheUsuarios = null;
export async function usuarios() {
  if (!cacheUsuarios) cacheUsuarios = await db.select("usuarios");
  return cacheUsuarios;
}
export function limpiarCache() { cacheUsuarios = null; }
export async function nombreUsuario(id) {
  const u = (await usuarios()).find((x) => x.id === id);
  return u ? u.nombre : "";
}

// Rellena las imágenes privadas con su enlace temporal
export function cargarImagenes(el) {
  el.querySelectorAll("img[data-path]").forEach(async (img) => {
    const url = await db.url(img.dataset.bucket || "fotos", img.dataset.path);
    if (url) img.src = url;
  });
  el.querySelectorAll("button[data-foto]").forEach((b) => {
    b.onclick = async () => { const u = await db.url("fotos", b.dataset.foto); if (u) verFoto(u); };
  });
}

// Abre o descarga un archivo privado (recibo, documento)
export async function abrirArchivo(bucket, path, nombre = "documento") {
  const url = await db.url(bucket, path);
  if (!url) throw new Error("No se ha podido abrir el archivo");
  const a = document.createElement("a");
  a.href = url;
  if (url.startsWith("data:")) a.download = nombre;
  else { a.target = "_blank"; a.rel = "noopener"; }
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- Calendario ----------
export function eventosDelDia(eventos, fecha) {
  return eventos.filter((e) => e.fecha <= fecha && (e.fecha_fin || e.fecha) >= fecha);
}
// Estado de la guardería en una fecha
export function estadoDia(eventos, fecha) {
  const evs = eventosDelDia(eventos, fecha);
  const dsem = new Date(fecha + "T12:00:00Z").getUTCDay();
  const cierre = evs.find((e) => e.tipo === "cierre" || e.tipo === "festivo");
  const especial = evs.find((e) => e.tipo === "horario_especial");
  const minimos = evs.find((e) => e.tipo === "servicios_minimos");
  const otros = evs.filter((e) => e.tipo === "evento");
  if (cierre) return { clase: "cerrado", e: "🔒", t: "Cerrado", detalle: cierre.titulo, evs };
  if (dsem === 0 || dsem === 6) return { clase: "finde", e: "🌙", t: "Fin de semana", detalle: "La guardería está cerrada", evs };
  if (especial) return { clase: "especial", e: "⏰", t: `Abrimos de ${hora(especial.hora_inicio)} a ${hora(especial.hora_fin)}`, detalle: especial.titulo + (minimos ? " · servicios mínimos" : ""), evs };
  if (minimos) return { clase: "minimos", e: "👩‍🍼", t: "Servicios mínimos", detalle: CFG.HORARIO || "", evs };
  return { clase: "abierto", e: "🟢", t: "Abrimos con normalidad", detalle: CFG.HORARIO || "", evs, otros };
}
const hora = (t) => (t ? String(t).slice(0, 5).replace(/^0/, "") : "");

export function chipEvento(tipo) {
  const t = TIPOS_EVENTO[tipo] || TIPOS_EVENTO.evento;
  return `<span class="chip ${t.c}">${t.e} ${t.t}</span>`;
}
export function textoHorario(e) {
  if (e.hora_inicio && e.hora_fin) return `De ${hora(e.hora_inicio)} a ${hora(e.hora_fin)}`;
  if (e.hora_inicio) return `A las ${hora(e.hora_inicio)}`;
  return "";
}
export function rangoFechas(e) {
  return e.fecha_fin && e.fecha_fin !== e.fecha ? `Del ${fechaCorta(e.fecha)} al ${fechaCorta(e.fecha_fin)}` : fechaCorta(e.fecha);
}

// ---------- Actividades ----------
// fotosPorActividad: { actividadId: [foto, ...] } (ya filtradas por permisos)
export function tarjetaActividad(a, fotos = [], { editable = false, etiquetas = null } = {}) {
  return `<article class="tarjeta">
    <div class="tarjeta-cab"><h3>🎨 ${esc(a.titulo)}</h3>${editable ? `<button class="btn-icono" data-borrar-act="${a.id}" aria-label="Borrar actividad">${icono("basura")}</button>` : ""}</div>
    <p class="suave peq" style="margin-top:-.2rem">${esc(fechaCorta(a.fecha))} · ${esc(cuando(a.creado_en).split(", ")[1] || "")}</p>
    ${a.descripcion ? `<p class="cuerpo-texto">${esc(a.descripcion)}</p>` : ""}
    ${fotos.length ? `<div class="fotos">${fotos.map((f) => `<button data-foto="${esc(f.path)}" aria-label="Ver foto"><img data-path="${esc(f.path)}" alt="Foto de la actividad" loading="lazy"></button>`).join("")}</div>` : ""}
    ${etiquetas ? `<p class="peq suave" style="margin:.5rem 0 0">${etiquetas}</p>` : ""}
  </article>`;
}

export async function fotosDe(actividades) {
  if (!actividades.length) return {};
  const fotos = await db.select("actividad_fotos", { actividad_id: actividades.map((a) => a.id) });
  const m = {};
  fotos.forEach((f) => (m[f.actividad_id] ||= []).push(f));
  return m;
}

export function boton(txt, attrs = "", clase = "") {
  return `<button class="btn ${clase}" ${attrs}>${txt}</button>`;
}

export function enlaceFila(href, ico, titulo, sub = "", derecha = "") {
  return `<a class="fila" href="${href}"><span class="ico">${ico}</span><span class="cuerpo"><b>${esc(titulo)}</b>${sub ? `<span class="suave">${sub}</span>` : ""}</span>${derecha}<span class="chev">${icono("sig", 'width="18" height="18"')}</span></a>`;
}

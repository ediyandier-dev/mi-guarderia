/* MI PEQUE (familias): diario, merienda y actividades con fotos de un día. */
import { db } from "../data.js";
import { ctx } from "../app.js";
import { esc, icono, hoyISO, sumaDias, fechaLarga, edad, ANIMOS, PANAL, MERIENDA, minutosEntre, duracion, avatar, vacio } from "../ui.js";
import { cargarImagenes, tarjetaActividad } from "../comun.js";

export default async function peque(main) {
  const n = ctx.nino;
  if (!n) { main.innerHTML = vacio("👶", "Todavía no hay ningún niño vinculado a tu cuenta."); return; }
  let dia = hoyISO();

  const pintar = async () => {
    const [diario] = await db.select("diario", { nino_id: n.id, fecha: dia });
    const [mer] = await db.select("meriendas", { nino_id: n.id, fecha: dia });
    const acts = await db.select("actividades", { clase_id: n.clase_id, fecha: dia }, { orden: "creado_en" });
    // Solo llegan las fotos donde sale este niño (lo filtra el servidor)
    const fotos = acts.length ? await db.select("actividad_fotos", { actividad_id: acts.map((a) => a.id) }) : [];
    const etiquetas = fotos.length ? await db.select("foto_ninos", { foto_id: fotos.map((f) => f.id), nino_id: n.id }) : [];
    const mias = new Set(etiquetas.map((e) => e.foto_id));
    const porAct = {};
    fotos.filter((f) => mias.has(f.id)).forEach((f) => (porAct[f.actividad_id] ||= []).push(f));
    const clase = ctx.clases.find((c) => c.id === n.clase_id);

    main.innerHTML = `
      <div class="tarjeta"><div class="nino-fila">${avatar(n.nombre, 54)}<div><h2 style="margin:0">${esc(n.nombre)} ${esc(n.apellidos || "")}</h2>
        <div class="suave peq">${esc(edad(n.fecha_nacimiento))}${clase ? " · Clase " + esc(clase.nombre) : ""}</div>
        ${n.alergias ? `<span class="chip rojo" style="margin-top:.3rem">⚠️ Alergia: ${esc(n.alergias)}</span>` : ""}</div></div></div>
      <div class="dia-nav"><button class="btn-icono" data-d="-1" aria-label="Día anterior">${icono("atras")}</button>
        <b>${dia === hoyISO() ? "Hoy, " : ""}${esc(fechaLarga(dia))}</b>
        <button class="btn-icono" data-d="1" aria-label="Día siguiente" ${dia >= hoyISO() ? "disabled style='opacity:.35'" : ""}>${icono("sig")}</button></div>
      ${tarjetaDiario(diario)}
      ${tarjetaMerienda(mer)}
      <div class="seccion-titulo">Actividades</div>
      ${acts.length ? acts.map((a) => tarjetaActividad(a, porAct[a.id] || [])).join("") : `<div class="tarjeta">${vacio("🎨", "No hay actividades publicadas este día.")}</div>`}`;
    main.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { const nd = sumaDias(dia, Number(b.dataset.d)); if (nd <= hoyISO()) { dia = nd; pintar(); } }));
    cargarImagenes(main);
  };
  await pintar();
}

export function tarjetaDiario(d) {
  if (!d) return `<div class="tarjeta"><h3>📒 Diario</h3>${vacio("✏️", "La profe aún no ha rellenado el diario de este día.")}</div>`;
  const siestas = d.siestas || [], panales = d.panales || [];
  const total = siestas.reduce((s, x) => s + minutosEntre(x.inicio, x.fin), 0);
  const an = ANIMOS[d.animo];
  return `<div class="tarjeta"><h3>📒 Diario</h3>
    <div class="linea-dato"><span class="em">😴</span><div class="tx"><b>Siesta</b>${siestas.length ? siestas.map((s) => `${esc(s.inicio)}${s.fin ? " a " + esc(s.fin) : " (durmiendo)"}`).join(" · ") + (total ? ` <span class="suave">(${esc(duracion(total))})</span>` : "") : "Sin siesta"}</div></div>
    <div class="linea-dato"><span class="em">🧷</span><div class="tx"><b>Pañales (${panales.length})</b>${panales.length ? panales.map((p) => `${esc(p.hora)} ${esc(PANAL[p.tipo] || p.tipo)}`).join("<br>") : "Sin cambios registrados"}</div></div>
    <div class="linea-dato"><span class="em">${an ? an.e : "🙂"}</span><div class="tx"><b>Estado de ánimo</b>${an ? an.t : "Sin registrar"}</div></div>
    ${d.observaciones ? `<div class="linea-dato"><span class="em">📝</span><div class="tx"><b>Observaciones</b><span class="cuerpo-texto">${esc(d.observaciones)}</span></div></div>` : ""}
  </div>`;
}

export function tarjetaMerienda(m) {
  if (!m) return `<div class="tarjeta"><h3>🍎 Merienda</h3><p class="suave peq" style="margin:0">Sin registrar todavía. Recuerda que cada peque trae su merienda de casa.</p></div>`;
  const c = MERIENDA[m.cuanto];
  return `<div class="tarjeta"><h3>🍎 Merienda</h3>
    <div class="linea-dato"><span class="em">🎒</span><div class="tx"><b>Trajo de casa</b>${esc(m.que_trajo || "—")}</div></div>
    <div class="linea-dato"><span class="em">${c ? c.e : "•"}</span><div class="tx"><b>¿Cuánto comió?</b>${c ? `<span class="chip ${c.c}">${c.t}</span>` : "—"}</div></div>
    ${m.observaciones ? `<div class="linea-dato"><span class="em">📝</span><div class="tx"><b>Observaciones</b>${esc(m.observaciones)}</div></div>` : ""}</div>`;
}

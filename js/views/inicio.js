/* INICIO: avisos urgentes, aviso del día, estado de la guardería y resumen de hoy. */
import { db } from "../data.js";
import { ctx } from "../app.js";
import { esc, hoyISO, sumaDias, fechaLarga, cuando, duracion, minutosEntre, ANIMOS, MERIENDA, icono } from "../ui.js";
import { estadoDia, cargarImagenes, fotosDe } from "../comun.js";

export default async function inicio(main) {
  const hoy = hoyISO(), manana = sumaDias(hoy, 1);
  const eventos = await db.select("eventos_calendario", { fecha: { lte: manana } });
  const estHoy = estadoDia(eventos, hoy);
  const estMan = estadoDia(eventos, manana);
  const avisos = await db.select("avisos", {}, { orden: "publicado_en", desc: true });
  const nombre = db.usuario.nombre.split(" ")[0];

  let html = `<h1>Hola, ${esc(nombre)} 👋</h1><p class="suave cap" style="margin-top:-.2rem">${esc(fechaLarga(hoy))}</p>`;

  // Avisos urgentes (últimos 10 días)
  const leidos = db.esStaff() ? new Set() : new Set((await db.select("lecturas_avisos", { usuario_id: db.usuario.id })).map((l) => l.aviso_id));
  const limite = new Date(Date.now() - 10 * 864e5).toISOString();
  const urgentes = avisos.filter((a) => a.urgente && a.publicado_en >= limite);
  urgentes.forEach((a) => {
    html += `<a href="#/avisos/${a.id}" class="tarjeta urgente" style="display:block;text-decoration:none;color:inherit">
      <span class="chip rojo">🚨 Urgente</span> ${!db.esStaff() && !leidos.has(a.id) ? '<span class="chip">Sin leer</span>' : ""}
      <h3 style="margin:.5rem 0 .2rem">${esc(a.titulo)}</h3><p class="suave peq" style="margin:0">${esc(a.cuerpo.slice(0, 110))}${a.cuerpo.length > 110 ? "…" : ""}</p></a>`;
  });

  // Estado de hoy y recordatorio de mañana
  html += `<div class="tarjeta destacada"><div class="estado-hoy"><span class="grande">${estHoy.e}</span><div><b style="font-size:1.1rem">Hoy: ${esc(estHoy.t)}</b><div class="suave peq">${esc(estHoy.detalle)}</div></div></div></div>`;
  if (estMan.clase === "cerrado" || estMan.clase === "especial" || estMan.evs.some((e) => e.fecha === manana)) {
    html += `<a href="#/calendario" class="tarjeta" style="display:block;text-decoration:none;color:inherit;border-left:5px solid var(--aviso)">
      <b>🔔 Mañana: ${esc(estMan.t)}</b><div class="suave peq">${esc(estMan.evs.filter((e) => e.fecha === manana || e.tipo !== "servicios_minimos").map((e) => e.titulo).join(" · ") || estMan.detalle)}</div></a>`;
  }

  // Aviso del día: el más reciente no urgente
  const delDia = avisos.find((a) => !a.urgente);
  if (delDia) {
    html += `<div class="seccion-titulo">Aviso del día</div>
    <a href="#/avisos/${delDia.id}" class="tarjeta" style="display:block;text-decoration:none;color:inherit">
      <div class="tarjeta-cab"><h3>📣 ${esc(delDia.titulo)}</h3>${!db.esStaff() && !leidos.has(delDia.id) ? '<span class="punto"></span>' : ""}</div>
      <p class="suave peq" style="margin:0">${esc(cuando(delDia.publicado_en))} · ${esc(delDia.cuerpo.slice(0, 120))}${delDia.cuerpo.length > 120 ? "…" : ""}</p></a>`;
  }

  html += db.esStaff() ? await resumenStaff(hoy, avisos) : await resumenFamilia(hoy);
  main.innerHTML = html;
  cargarImagenes(main);
}

async function resumenFamilia(hoy) {
  const n = ctx.nino;
  if (!n) return `<div class="tarjeta">Todavía no hay ningún niño vinculado a tu cuenta. Habla con la guardería.</div>`;
  const [diario] = await db.select("diario", { nino_id: n.id, fecha: hoy });
  const [mer] = await db.select("meriendas", { nino_id: n.id, fecha: hoy });
  const acts = await db.select("actividades", { clase_id: n.clase_id, fecha: hoy });
  const fotos = Object.values(await fotosDe(acts)).flat();
  const pend = (await db.select("autorizaciones", { nino_id: n.id, estado: "pendiente" })).length;
  const msgs = await db.select("mensajes", { nino_id: n.id, creado_en: { gte: new Date(Date.now() - 864e5).toISOString() } });
  const salud = await db.select("salud_avisos", { nino_id: n.id, fecha: hoy });

  const siesta = (diario?.siestas || []).reduce((s, x) => s + minutosEntre(x.inicio, x.fin), 0);
  const animo = ANIMOS[diario?.animo];
  const merT = mer ? MERIENDA[mer.cuanto] : null;

  let h = `<div class="seccion-titulo">Hoy con ${esc(n.nombre)}</div>`;
  salud.forEach((s) => {
    h += `<a href="#/mas/salud" class="tarjeta urgente" style="display:block;text-decoration:none;color:inherit"><b>${s.tipo === "fiebre" ? "🌡️ Aviso de fiebre" : s.tipo === "medicacion_dada" ? "💊 Medicación dada" : "🩹 Aviso de salud"} · ${esc(s.hora || "")}</b>
      <div class="peq">${s.temperatura ? esc(String(s.temperatura).replace(".", ",")) + " ºC · " : ""}${esc(s.descripcion || "")}</div></a>`;
  });
  h += `<a href="#/peque" class="tarjeta" style="display:block;text-decoration:none;color:inherit">
    <div class="resumen-grid">
      <div class="dato"><div class="et">😴 Siesta</div><div class="val">${siesta ? esc(duracion(siesta)) : "—"}</div></div>
      <div class="dato"><div class="et">🧷 Pañales</div><div class="val">${diario?.panales?.length ?? "—"}</div></div>
      <div class="dato"><div class="et">Ánimo</div><div class="val">${animo ? animo.e + " " + animo.t : "—"}</div></div>
      <div class="dato"><div class="et">🍎 Merienda</div><div class="val">${merT ? merT.e + " " + merT.t : "—"}</div></div>
    </div>
    ${diario?.observaciones ? `<p class="peq" style="margin:.7rem 0 0">📝 ${esc(diario.observaciones)}</p>` : ""}
    ${!diario && !mer ? `<p class="suave peq" style="margin:.7rem 0 0">La profe irá rellenando el diario a lo largo del día.</p>` : ""}
  </a>`;
  if (acts.length) {
    h += `<a href="#/peque" class="tarjeta" style="display:block;text-decoration:none;color:inherit"><b>🎨 ${acts.length} ${acts.length === 1 ? "actividad" : "actividades"} hoy</b>
      <div class="suave peq">${acts.map((a) => esc(a.titulo)).join(" · ")}</div>
      ${fotos.length ? `<div class="fotos">${fotos.slice(0, 3).map((f) => `<span style="aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--borde)"><img data-path="${esc(f.path)}" alt="" style="width:100%;height:100%;object-fit:cover"></span>`).join("")}</div>` : ""}</a>`;
  }
  if (pend || msgs.length) {
    h += `<div class="tarjeta"><ul class="lista">
      ${pend ? `<li><a class="fila" href="#/mas/autorizaciones"><span class="ico">${icono("firma")}</span><span class="cuerpo"><b>${pend} ${pend === 1 ? "autorización pendiente" : "autorizaciones pendientes"}</b><span class="suave">Necesitamos tu firma</span></span><span class="badge">${pend}</span></a></li>` : ""}
      ${msgs.length ? `<li><a class="fila" href="#/mas/mensajes"><span class="ico">${icono("mensaje")}</span><span class="cuerpo"><b>Mensaje de la profesora</b><span class="suave">${esc(msgs[msgs.length - 1].cuerpo.slice(0, 80))}</span></span></a></li>` : ""}
    </ul></div>`;
  }
  return h;
}

async function resumenStaff(hoy, avisos) {
  const ninos = ctx.ninos;
  const ids = ninos.map((n) => n.id);
  const diarios = await db.select("diario", { fecha: hoy, nino_id: ids });
  const mers = await db.select("meriendas", { fecha: hoy, nino_id: ids });
  const acts = await db.select("actividades", { fecha: hoy });
  const pend = await db.select("autorizaciones", { estado: "pendiente" });
  const salud = await db.select("salud_avisos", { fecha: hoy });
  const recientes = avisos.slice(0, 3);
  const lecturas = recientes.length ? await db.select("lecturas_avisos", { aviso_id: recientes.map((a) => a.id) }) : [];
  const familias = await db.select("familias");

  let h = `<div class="seccion-titulo">Hoy en clase</div>
  <div class="tarjeta"><div class="resumen-grid">
    <div class="dato"><div class="et">👶 Niños</div><div class="val">${ninos.length}</div></div>
    <div class="dato"><div class="et">📒 Diarios</div><div class="val">${diarios.length}/${ninos.length}</div></div>
    <div class="dato"><div class="et">🍎 Meriendas</div><div class="val">${mers.length}/${ninos.length}</div></div>
    <div class="dato"><div class="et">🎨 Actividades</div><div class="val">${acts.length}</div></div>
  </div>
  <div class="fila-btns" style="margin-top:.8rem"><a class="btn" href="#/clase/diario">Rellenar diario</a><a class="btn sec" href="#/clase/actividad">Nueva actividad</a></div></div>`;

  if (salud.length) h += `<a href="#/mas/salud" class="tarjeta urgente" style="display:block;text-decoration:none;color:inherit"><b>🩺 ${salud.length} ${salud.length === 1 ? "aviso" : "avisos"} de salud hoy</b><div class="peq">${salud.map((s) => esc(ctx.nombreNino(s.nino_id)) + " (" + esc(s.tipo === "fiebre" ? "fiebre" : s.tipo === "medicacion_dada" ? "medicación" : "otro") + ")").join(", ")}</div></a>`;

  h += `<div class="seccion-titulo">Últimos avisos · lecturas</div><div class="tarjeta"><ul class="lista">`;
  recientes.forEach((a) => {
    const destinatarios = new Set(familias.filter((f) => !a.clase_id || ninos.find((n) => n.id === f.nino_id && n.clase_id === a.clase_id)).map((f) => f.usuario_id));
    const leidos = lecturas.filter((l) => l.aviso_id === a.id && destinatarios.has(l.usuario_id)).length;
    const pct = destinatarios.size ? Math.round((leidos / destinatarios.size) * 100) : 0;
    h += `<li><a class="fila" href="#/avisos/${a.id}"><span class="cuerpo"><b>${a.urgente ? "🚨 " : ""}${esc(a.titulo)}</b><span class="suave">Leído por ${leidos} de ${destinatarios.size} familias</span><div class="barra-prog"><i style="width:${pct}%"></i></div></span></a></li>`;
  });
  if (!recientes.length) h += `<li class="suave">Aún no hay avisos.</li>`;
  h += `</ul></div>`;
  if (pend.length) h += `<a href="#/mas/autorizaciones" class="tarjeta" style="display:block;text-decoration:none;color:inherit"><b>✍️ ${pend.length} ${pend.length === 1 ? "autorización pendiente" : "autorizaciones pendientes"} de firma</b><div class="suave peq">Las familias aún no las han firmado</div></a>`;
  return h;
}

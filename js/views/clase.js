/* CLASE (profesoras y dirección): resumen de la clase, diario rápido, actividades con fotos. */
import { db } from "../data.js";
import { ctx, ir } from "../app.js";
import { esc, icono, hoyISO, sumaDias, fechaLarga, horaAhora, edad, ANIMOS, PANAL, MERIENDA, avatar, toast, modal, confirmar, comprimirImagen, vacio, datosForm } from "../ui.js";
import { cargarImagenes, tarjetaActividad, fotosDe } from "../comun.js";
import { tarjetaDiario, tarjetaMerienda } from "./peque.js";

let claseSel = null;

export default async function clase(main, sub) {
  if (!db.esStaff()) return ir("inicio");
  if (!claseSel || !ctx.clases.some((c) => c.id === claseSel)) claseSel = ctx.clases[0]?.id || null;
  const [ruta, param] = (sub || "").split("/");
  if (ruta === "diario") return diarioClase(main);
  if (ruta === "nino" && param) return fichaNino(main, param);
  await resumen(main);
  if (ruta === "actividad") formActividad(main);
}

const ninosClase = () => ctx.ninos.filter((n) => n.clase_id === claseSel);
const selectorClase = () => ctx.clases.length > 1
  ? `<div class="pestanas">${ctx.clases.map((c) => `<button data-clase="${c.id}" class="${c.id === claseSel ? "sel" : ""}">${esc(c.nombre)}</button>`).join("")}</div>` : "";
function enlazarClase(main, repintar) {
  main.querySelectorAll("[data-clase]").forEach((b) => (b.onclick = () => { claseSel = b.dataset.clase; repintar(); }));
}

async function resumen(main) {
  const hoy = hoyISO();
  const ninos = ninosClase();
  const ids = ninos.map((n) => n.id);
  const [diarios, mers, acts] = await Promise.all([
    db.select("diario", { fecha: hoy, nino_id: ids }),
    db.select("meriendas", { fecha: hoy, nino_id: ids }),
    db.select("actividades", { clase_id: claseSel, fecha: { gte: sumaDias(hoy, -6) } }, { orden: "creado_en", desc: true }),
  ]);
  const fotos = await fotosDe(acts);
  const todasFotos = Object.values(fotos).flat();
  const etiquetas = todasFotos.length ? await db.select("foto_ninos", { foto_id: todasFotos.map((f) => f.id) }) : [];
  const clase = ctx.clases.find((c) => c.id === claseSel);

  main.innerHTML = `<h1>${clase ? "Clase " + esc(clase.nombre) : "Clase"}</h1>${selectorClase()}
    <div class="fila-btns" style="margin-bottom:1rem"><a class="btn" href="#/clase/diario">📒 Diario de hoy</a><button class="btn sec" data-nueva-act>📷 Nueva actividad</button></div>
    <div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${ninos.map((n) => {
      const d = diarios.find((x) => x.nino_id === n.id), m = mers.find((x) => x.nino_id === n.id);
      return `<li><a class="fila" href="#/clase/nino/${n.id}">${avatar(n.nombre)}<span class="cuerpo"><b>${esc(n.nombre)} ${esc(n.apellidos || "")}</b>
        <span class="estado-bar">${d ? `<span class="chip verde">📒 Diario</span>` : `<span class="chip ambar">📒 Pendiente</span>`}${m ? `<span class="chip verde">🍎 ${esc(MERIENDA[m.cuanto]?.t || "")}</span>` : ""}${d?.animo ? `<span class="chip">${ANIMOS[d.animo]?.e || ""}</span>` : ""}${n.alergias ? '<span class="chip rojo">⚠️ Alergia</span>' : ""}</span></span></a></li>`;
    }).join("") || `<li>${vacio("👶", "No hay niños en esta clase. Dirección puede darlos de alta en Más → Gestión.")}</li>`}</ul></div>
    <div class="seccion-titulo">Actividades de la última semana</div>
    ${acts.length ? acts.map((a) => {
      const fs = fotos[a.id] || [];
      const nombres = [...new Set(etiquetas.filter((e) => fs.some((f) => f.id === e.foto_id)).map((e) => ctx.nombreNino(e.nino_id)))].filter(Boolean);
      return tarjetaActividad(a, fs, { editable: true, etiquetas: nombres.length ? "📷 Salen: " + esc(nombres.join(", ")) : "" });
    }).join("") : `<div class="tarjeta">${vacio("🎨", "Aún no hay actividades esta semana.")}</div>`}`;
  enlazarClase(main, () => resumen(main));
  main.querySelector("[data-nueva-act]").onclick = () => formActividad(main);
  main.querySelectorAll("[data-borrar-act]").forEach((b) => (b.onclick = async () => {
    if (!(await confirmar("Se borrará la actividad y sus fotos.", { si: "Borrar", peligro: true }))) return;
    try { await db.remove("actividades", b.dataset.borrarAct); toast("Actividad borrada"); resumen(main); } catch (e) { toast(e.message); }
  }));
  cargarImagenes(main);
}

// ---------- Diario rápido de toda la clase ----------
async function diarioClase(main) {
  let dia = hoyISO();
  const pintar = async () => {
    const ninos = ninosClase();
    const ids = ninos.map((n) => n.id);
    const [diarios, mers] = await Promise.all([db.select("diario", { fecha: dia, nino_id: ids }), db.select("meriendas", { fecha: dia, nino_id: ids })]);
    main.innerHTML = `<button class="btn borde peq" data-volver>${icono("atras")} Clase</button>
      <h1 style="margin-top:.8rem">Diario de la clase</h1>${selectorClase()}
      <div class="dia-nav"><button class="btn-icono" data-d="-1" aria-label="Día anterior">${icono("atras")}</button><b>${dia === hoyISO() ? "Hoy, " : ""}${esc(fechaLarga(dia))}</b>
      <button class="btn-icono" data-d="1" aria-label="Día siguiente" ${dia >= hoyISO() ? "disabled style='opacity:.35'" : ""}>${icono("sig")}</button></div>
      <p class="ayuda" style="margin-top:-.4rem">Todo se guarda solo. Las familias lo ven al momento.</p>
      <div id="tarjetas"></div>`;
    const cont = main.querySelector("#tarjetas");
    if (!ninos.length) cont.innerHTML = vacio("👶", "No hay niños en esta clase.");
    ninos.forEach((n) => cont.appendChild(tarjetaRapida(n, dia, diarios.find((d) => d.nino_id === n.id), mers.find((m) => m.nino_id === n.id))));
    main.querySelector("[data-volver]").onclick = () => ir("clase");
    main.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { const nd = sumaDias(dia, Number(b.dataset.d)); if (nd <= hoyISO()) { dia = nd; pintar(); } }));
    enlazarClase(main, pintar);
  };
  await pintar();
}

function tarjetaRapida(n, dia, diarioIni, merIni) {
  const d = { nino_id: n.id, fecha: dia, siestas: [], panales: [], animo: "", observaciones: "", ...(diarioIni || {}) };
  const m = { nino_id: n.id, fecha: dia, que_trajo: "", cuanto: "", observaciones: "", ...(merIni || {}) };
  const el = document.createElement("div");
  el.className = "tarjeta";
  let estadoT;

  const marcar = (txt) => { const s = el.querySelector("[data-estado]"); if (s) { s.textContent = txt; clearTimeout(estadoT); estadoT = setTimeout(() => (s.textContent = ""), 2500); } };
  async function guardarDiario() {
    try {
      const fila = { nino_id: n.id, fecha: dia, siestas: d.siestas, panales: d.panales, animo: d.animo || null, observaciones: d.observaciones, autor_id: db.usuario.id };
      Object.assign(d, await db.upsert("diario", fila, "nino_id,fecha"));
      marcar("✓ Guardado");
    } catch (e) { toast(e.message); }
  }
  async function guardarMerienda() {
    try {
      if (!m.que_trajo && !m.cuanto) return;
      const fila = { nino_id: n.id, fecha: dia, que_trajo: m.que_trajo, cuanto: m.cuanto || null, observaciones: m.observaciones, autor_id: db.usuario.id };
      Object.assign(m, await db.upsert("meriendas", fila, "nino_id,fecha"));
      marcar("✓ Guardado");
    } catch (e) { toast(e.message); }
  }

  function pintar() {
    const abierta = d.siestas.find((s) => !s.fin);
    el.innerHTML = `<div class="tarjeta-cab"><div class="nino-fila">${avatar(n.nombre, 40)}<div><b>${esc(n.nombre)}</b>${n.alergias ? `<div class="peq" style="color:var(--peligro)">⚠️ ${esc(n.alergias)}</div>` : ""}</div></div><span class="peq" style="color:var(--ok);font-weight:700" data-estado></span></div>
      <label>😴 Siesta</label>
      <div class="fila-btns">${abierta ? `<button class="btn verde peq" data-despierta>☀️ Se ha despertado (${esc(abierta.inicio)})</button>` : `<button class="btn sec peq" data-duerme>🌙 Empieza la siesta</button>`}
        <button class="btn borde peq" data-siesta-manual>+ Añadir a mano</button></div>
      <div class="mini-lista">${d.siestas.map((s, i) => `<span class="chip azul">${esc(s.inicio)}–${esc(s.fin || "…")} <button aria-label="Quitar" data-qs="${i}">×</button></span>`).join("")}</div>
      <label>🧷 Pañal (se apunta con la hora actual)</label>
      <div class="segmento">${Object.entries(PANAL).map(([k, t]) => `<button type="button" data-panal="${k}">${t}</button>`).join("")}</div>
      <div class="mini-lista">${d.panales.map((p, i) => `<span class="chip">${esc(p.hora)} ${esc(PANAL[p.tipo] || p.tipo)} <button aria-label="Quitar" data-qp="${i}">×</button></span>`).join("")}</div>
      <label>Estado de ánimo</label>
      <div class="segmento emojis" data-animo data-toggle="1">${Object.entries(ANIMOS).map(([k, a]) => `<button data-v="${k}" aria-label="${a.t}">${a.e}<span>${a.t}</span></button>`).join("")}</div>
      <label>🍎 Merienda: ¿qué ha traído?</label>
      <input type="text" data-mer-que value="${esc(m.que_trajo)}" placeholder="Ej.: plátano y galletas" maxlength="120">
      <div class="segmento" data-mer-cuanto data-toggle="1" style="margin-top:.5rem">${Object.entries(MERIENDA).map(([k, c]) => `<button data-v="${k}">${c.e} ${c.t}</button>`).join("")}</div>
      <label>📝 Observaciones para la familia</label>
      <textarea data-obs maxlength="1000" style="min-height:70px" placeholder="Opcional">${esc(d.observaciones || "")}</textarea>`;

    // Siesta
    const duerme = el.querySelector("[data-duerme]");
    if (duerme) duerme.onclick = () => { d.siestas = [...d.siestas, { inicio: horaAhora(), fin: null }]; pintar(); guardarDiario(); };
    const desp = el.querySelector("[data-despierta]");
    if (desp) desp.onclick = () => { d.siestas = d.siestas.map((s) => (s.fin ? s : { ...s, fin: horaAhora() })); pintar(); guardarDiario(); };
    el.querySelector("[data-siesta-manual]").onclick = () => {
      const mm = modal("Añadir siesta", `<form><div class="dos-col"><div><label>Desde</label><input type="time" name="inicio" required></div><div><label>Hasta</label><input type="time" name="fin" required></div></div><button class="btn bloque" style="margin-top:1rem">Añadir</button></form>`);
      mm.el.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        const v = datosForm(e.target);
        if (v.fin <= v.inicio) return toast("La hora de fin debe ser posterior");
        d.siestas = [...d.siestas, { inicio: v.inicio, fin: v.fin }].sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
        mm.cerrar(); pintar(); guardarDiario();
      };
    };
    el.querySelectorAll("[data-qs]").forEach((b) => (b.onclick = () => { d.siestas = d.siestas.filter((_, i) => i !== Number(b.dataset.qs)); pintar(); guardarDiario(); }));
    // Pañales
    el.querySelectorAll("[data-panal]").forEach((b) => (b.onclick = () => { d.panales = [...d.panales, { hora: horaAhora(), tipo: b.dataset.panal }]; pintar(); guardarDiario(); }));
    el.querySelectorAll("[data-qp]").forEach((b) => (b.onclick = () => { d.panales = d.panales.filter((_, i) => i !== Number(b.dataset.qp)); pintar(); guardarDiario(); }));
    // Ánimo
    const segA = el.querySelector("[data-animo]");
    segA.querySelectorAll("button").forEach((b) => {
      b.type = "button";
      b.classList.toggle("sel", b.dataset.v === d.animo);
      b.onclick = () => { d.animo = d.animo === b.dataset.v ? "" : b.dataset.v; segA.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x.dataset.v === d.animo)); guardarDiario(); };
    });
    // Merienda
    const segM = el.querySelector("[data-mer-cuanto]");
    segM.querySelectorAll("button").forEach((b) => {
      b.type = "button";
      b.classList.toggle("sel", b.dataset.v === m.cuanto);
      b.onclick = () => { m.cuanto = m.cuanto === b.dataset.v ? "" : b.dataset.v; segM.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x.dataset.v === m.cuanto)); guardarMerienda(); };
    });
    el.querySelector("[data-mer-que]").onchange = (e) => { m.que_trajo = e.target.value.trim(); guardarMerienda(); };
    el.querySelector("[data-obs]").onchange = (e) => { d.observaciones = e.target.value.trim(); guardarDiario(); };
  }
  pintar();
  return el;
}

// ---------- Ficha de un niño ----------
async function fichaNino(main, id) {
  const n = ctx.ninos.find((x) => x.id === id);
  if (!n) { main.innerHTML = vacio("🔍", "Niño no encontrado"); return; }
  const hoy = hoyISO();
  const [[diario], [mer], auts, familias, usuarios] = await Promise.all([
    db.select("diario", { nino_id: id, fecha: hoy }),
    db.select("meriendas", { nino_id: id, fecha: hoy }),
    db.select("autorizaciones", { nino_id: id }),
    db.select("familias", { nino_id: id }),
    db.select("usuarios"),
  ]);
  const img = auts.find((a) => a.tipo === "imagen" && a.estado === "aceptada");
  const recogidas = auts.filter((a) => a.tipo === "recogida" && a.estado === "aceptada" && (!a.datos?.hasta || a.datos.hasta >= hoy));
  const meds = auts.filter((a) => a.tipo === "medicacion" && a.estado === "aceptada" && (!a.datos?.hasta || a.datos.hasta >= hoy));
  main.innerHTML = `<button class="btn borde peq" data-volver>${icono("atras")} Clase</button>
    <div class="tarjeta" style="margin-top:.8rem"><div class="nino-fila">${avatar(n.nombre, 56)}<div><h2 style="margin:0">${esc(n.nombre)} ${esc(n.apellidos || "")}</h2><div class="suave peq">${esc(edad(n.fecha_nacimiento))}</div></div></div>
      <div class="estado-bar" style="margin-top:.7rem">${img ? '<span class="chip verde">📷 Fotos autorizadas</span>' : '<span class="chip rojo">📷 Sin permiso de fotos</span>'}${n.alergias ? `<span class="chip rojo">⚠️ ${esc(n.alergias)}</span>` : ""}</div>
      ${n.notas ? `<p class="peq" style="margin:.6rem 0 0">📝 ${esc(n.notas)}</p>` : ""}</div>
    ${meds.length ? `<div class="tarjeta urgente"><b>💊 Medicación autorizada</b>${meds.map((a) => `<div class="peq">${esc(a.datos.medicamento)} · ${esc(a.datos.dosis || "")} · ${esc(a.datos.horario || "")} (hasta ${esc(a.datos.hasta || "—")})</div>`).join("")}</div>` : ""}
    ${recogidas.length ? `<div class="tarjeta" style="border-left:5px solid var(--aviso)"><b>🚸 Puede recogerle hoy también</b>${recogidas.map((a) => `<div class="peq">${esc(a.datos.nombre)} (${esc(a.datos.parentesco || "")}) · DNI ${esc(a.datos.dni || "")}</div>`).join("")}</div>` : ""}
    <div class="tarjeta"><h3>👪 Familia</h3><ul class="lista">${familias.map((f) => { const u = usuarios.find((x) => x.id === f.usuario_id); return u ? `<li class="fila" style="cursor:default"><span class="cuerpo"><b>${esc(u.nombre)}</b><span class="suave">${esc(f.parentesco || "")} · ${esc(u.email)}</span></span>${u.telefono ? `<a class="btn sec peq" href="tel:${esc(u.telefono.replace(/[^\d+]/g, ""))}">Llamar</a>` : ""}</li>` : ""; }).join("") || '<li class="suave">Sin familia vinculada</li>'}</ul>
      <a class="btn sec bloque" href="#/mas/mensajes/${n.id}" style="margin-top:.6rem">${icono("mensaje")} Escribir a la familia</a></div>
    <div class="seccion-titulo">Hoy</div>
    ${tarjetaDiario(diario)}${tarjetaMerienda(mer)}
    <a class="btn bloque" href="#/clase/diario">Editar en el diario de clase</a>`;
  main.querySelector("[data-volver]").onclick = () => ir("clase");
}

// ---------- Nueva actividad con fotos ----------
async function formActividad(main) {
  const ninos = ninosClase();
  const auts = await db.select("autorizaciones", { tipo: "imagen", estado: "aceptada", nino_id: ninos.map((n) => n.id) });
  const conPermiso = new Set(auts.map((a) => a.nino_id));
  const fotos = []; // { blob, url, ninos:Set }

  const m = modal("Nueva actividad", `<form>
    <label>¿Qué habéis hecho?</label><input name="titulo" type="text" required maxlength="120" placeholder="Ej.: Pintamos con los dedos">
    <label>Cuéntaselo a las familias</label><textarea name="descripcion" maxlength="2000" placeholder="Qué habéis hecho y qué han aprendido"></textarea>
    <div class="dos-col"><div><label>Fecha</label><input name="fecha" type="date" value="${hoyISO()}" max="${hoyISO()}" required></div>
    <div><label>Clase</label><select name="clase_id">${ctx.clases.map((c) => `<option value="${c.id}" ${c.id === claseSel ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></div></div>
    <label>Fotos</label>
    <label class="btn sec bloque" style="margin:0">${icono("foto")} Añadir fotos<input type="file" accept="image/*" multiple class="sr" data-fotos></label>
    <p class="ayuda">Marca quién sale en cada foto. Cada familia solo verá las fotos en las que sale su peque. Los niños sin permiso de fotos no se pueden marcar.</p>
    <div data-lista-fotos></div>
    <p class="error" data-err></p>
    <button class="btn bloque" type="submit">Publicar actividad</button></form>`);
  const f = m.el.querySelector("form");
  const lista = f.querySelector("[data-lista-fotos]");

  const pintarFotos = () => {
    lista.innerHTML = fotos.map((ft, i) => `<div class="tarjeta" style="padding:.7rem">
      <div style="display:flex;gap:.7rem;align-items:flex-start"><img src="${ft.url}" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:12px">
      <div style="flex:1"><div class="tarjeta-cab" style="margin-bottom:.3rem"><b class="peq">Foto ${i + 1}: ¿quién sale?</b><button type="button" class="btn-icono" data-quitar="${i}" aria-label="Quitar foto">${icono("basura")}</button></div>
      <div class="etiqueta-ninos">${ninos.map((n) => {
        const ok = conPermiso.has(n.id);
        return `<label class="${ok ? "" : "no"}" title="${ok ? "" : "Sin permiso de fotos"}"><input type="checkbox" data-f="${i}" data-n="${n.id}" ${ft.ninos.has(n.id) ? "checked" : ""} ${ok ? "" : "disabled"}>${esc(n.nombre)}</label>`;
      }).join("")}</div></div></div></div>`).join("");
    lista.querySelectorAll("[data-quitar]").forEach((b) => (b.onclick = () => { fotos.splice(Number(b.dataset.quitar), 1); pintarFotos(); }));
    lista.querySelectorAll("input[data-f]").forEach((c) => (c.onchange = () => { const s = fotos[c.dataset.f].ninos; c.checked ? s.add(c.dataset.n) : s.delete(c.dataset.n); }));
  };
  f.querySelector("[data-fotos]").onchange = async (e) => {
    for (const file of e.target.files) {
      if (fotos.length >= 12) { toast("Máximo 12 fotos por actividad"); break; }
      try {
        const blob = await comprimirImagen(file, db.demo ? 900 : 1600, db.demo ? 0.7 : 0.8);
        fotos.push({ blob, url: URL.createObjectURL(blob), ninos: new Set() });
      } catch (err) { toast(err.message); }
    }
    e.target.value = "";
    pintarFotos();
  };

  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    const err = f.querySelector("[data-err]");
    if (!d.titulo) return (err.textContent = "Pon un título.");
    if (fotos.some((ft) => !ft.ninos.size)) return (err.textContent = "Marca al menos un niño en cada foto (si no, ninguna familia la verá).");
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Subiendo…";
    try {
      const [act] = await db.insert("actividades", { titulo: d.titulo, descripcion: d.descripcion, fecha: d.fecha, clase_id: d.clase_id, autor_id: db.usuario.id });
      for (const ft of fotos) {
        const path = await db.subir("fotos", ft.blob, "foto.jpg");
        const [foto] = await db.insert("actividad_fotos", { actividad_id: act.id, path });
        await db.insert("foto_ninos", [...ft.ninos].map((nino_id) => ({ foto_id: foto.id, nino_id })));
      }
      m.cerrar(); toast("Actividad publicada"); fotos.forEach((ft) => URL.revokeObjectURL(ft.url));
      if (location.hash !== "#/clase") ir("clase"); else resumen(main);
    } catch (e2) { err.textContent = e2.message; btn.disabled = false; btn.textContent = "Publicar actividad"; }
  };
}

/* MÁS: mensajes, autorizaciones, pagos y documentos, salud y ajustes. */
import { db } from "../data.js";
import { ctx, ir } from "../app.js";
import { esc, icono, cuando, hoyISO, fechaCorta, mesAnio, euros, toast, modal, confirmar, datosForm, vacio, avatar, TIPOS_AUT, CFG } from "../ui.js";
import { nombreUsuario, abrirArchivo, enlaceFila } from "../comun.js";
import { firmaHTML, activarFirma } from "../firma.js";
import { activarPush, pushSoportado, permisoPush, esIOS, estaInstalada, puedeInstalar, instalar } from "../push.js";

export default async function mas(main, sub) {
  const [seccion, param] = (sub || "").split("/");
  const S = { mensajes, autorizaciones, pagos, documentos, salud, ajustes };
  if (S[seccion]) {
    main.innerHTML = `<button class="btn borde peq" data-volver>${icono("atras")} Más</button><div id="sec" style="margin-top:.8rem"></div>`;
    main.querySelector("[data-volver]").onclick = () => ir(param && seccion === "mensajes" && db.esStaff() ? "mas/mensajes" : "mas");
    return S[seccion](main.querySelector("#sec"), param);
  }
  return menu(main);
}

async function menu(main) {
  let pendAut = 0;
  if (!db.esStaff() && ctx.nino) pendAut = (await db.select("autorizaciones", { nino_id: ctx.nino.id, estado: "pendiente" })).length;
  const it = (href, ic, t, d, badge = 0) => `<a href="${href}"><span class="ico">${icono(ic)}</span><b>${t}</b><span class="suave peq">${d}</span>${badge ? `<span class="badge">${badge}</span>` : ""}</a>`;
  main.innerHTML = `<h1>Más</h1><div class="grid-menu">
    ${it("#/mas/mensajes", "mensaje", "Mensajes", db.esStaff() ? "Escribe a las familias" : "De la profesora")}
    ${it("#/mas/autorizaciones", "firma", "Autorizaciones", "Recogidas, excursiones y fotos", pendAut)}
    ${it("#/mas/pagos", "euro", "Pagos", "Mensualidades y recibos")}
    ${it("#/mas/documentos", "doc", "Documentos", "Para descargar")}
    ${it("#/mas/salud", "salud", "Salud", "Medicación, fiebre y vacunas")}
    ${db.esDireccion() ? it("#/gestion", "gestion", "Gestión", "Clases, niños y familias") : ""}
    ${it("#/mas/ajustes", "ajustes", "Ajustes", "Notificaciones y cuenta")}
  </div>
  ${CFG.TELEFONO || CFG.EMAIL || CFG.DIRECCION ? `<div class="tarjeta" style="margin-top:1rem"><h3>📍 ${esc(CFG.NOMBRE)}</h3>
    ${CFG.DIRECCION ? `<p class="peq">${esc(CFG.DIRECCION)}</p>` : ""}${CFG.HORARIO ? `<p class="peq suave">${esc(CFG.HORARIO)}</p>` : ""}
    <div class="fila-btns">${CFG.TELEFONO ? `<a class="btn sec peq" href="tel:${esc(CFG.TELEFONO.replace(/[^\d+]/g, ""))}">Llamar</a>` : ""}${CFG.EMAIL ? `<a class="btn borde peq" href="mailto:${esc(CFG.EMAIL)}">Email</a>` : ""}</div></div>` : ""}`;
}

// =================== MENSAJES ===================
async function mensajes(el, ninoId) {
  if (!db.esStaff()) {
    const n = ctx.nino;
    if (!n) { el.innerHTML = vacio("💬", "Sin niño vinculado."); return; }
    const lista = await db.select("mensajes", { nino_id: n.id }, { orden: "creado_en", desc: true });
    const nombres = {};
    for (const msj of lista) nombres[msj.autor_id] ||= await nombreUsuario(msj.autor_id);
    el.innerHTML = `<h1>Mensajes</h1><p class="suave peq">Aquí te escribe la profesora sobre ${esc(n.nombre)}. ${CFG.TELEFONO ? `Si necesitas algo, llama a la guardería: <a href="tel:${esc(CFG.TELEFONO.replace(/[^\d+]/g, ""))}">${esc(CFG.TELEFONO)}</a>.` : "Si necesitas algo, habla con la guardería."}</p>
      ${lista.length ? lista.map((msj) => `<div class="mensaje"><div class="meta">${esc(nombres[msj.autor_id] || "Guardería")} · ${esc(cuando(msj.creado_en))}</div><div class="cuerpo-texto">${esc(msj.cuerpo)}</div></div>`).join("") : vacio("💬", "Todavía no tienes mensajes.")}`;
    return;
  }
  if (ninoId) return hiloStaff(el, ninoId);
  const todos = await db.select("mensajes", {}, { orden: "creado_en", desc: true });
  el.innerHTML = `<h1>Mensajes</h1><p class="suave peq">Elige a qué familia quieres escribir. Las familias solo pueden leer.</p>
    <div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${ctx.ninos.map((n) => {
      const ult = todos.find((m) => m.nino_id === n.id);
      return `<li><a class="fila" href="#/mas/mensajes/${n.id}">${avatar(n.nombre, 42)}<span class="cuerpo"><b>Familia de ${esc(n.nombre)}</b><span class="suave">${ult ? esc(cuando(ult.creado_en)) + " · " + esc(ult.cuerpo.slice(0, 60)) : "Sin mensajes"}</span></span></a></li>`;
    }).join("")}</ul></div>`;
}

async function hiloStaff(el, ninoId) {
  const n = ctx.ninos.find((x) => x.id === ninoId);
  if (!n) { el.innerHTML = vacio("🔍", "Niño no encontrado"); return; }
  const lista = await db.select("mensajes", { nino_id: ninoId }, { orden: "creado_en", desc: true });
  el.innerHTML = `<h1>Familia de ${esc(n.nombre)}</h1>
    <form class="tarjeta" data-form><label for="msj" style="margin-top:0">Nuevo mensaje</label><textarea id="msj" maxlength="2000" required placeholder="Escribe a la familia de ${esc(n.nombre)}"></textarea>
    <button class="btn bloque" style="margin-top:.6rem">${icono("mensaje")} Enviar</button><p class="ayuda">La familia recibirá una notificación.</p></form>
    ${lista.map((m) => `<div class="mensaje"><div class="meta">${esc(cuando(m.creado_en))}</div><div class="cuerpo-texto">${esc(m.cuerpo)}</div>
      ${m.autor_id === db.usuario.id ? `<button class="btn borde peq" data-borrar="${m.id}" style="margin-top:.4rem">Borrar</button>` : ""}</div>`).join("")}`;
  el.querySelector("[data-form]").onsubmit = async (e) => {
    e.preventDefault();
    const t = el.querySelector("#msj").value.trim();
    if (!t) return;
    try { await db.insert("mensajes", { nino_id: ninoId, cuerpo: t, autor_id: db.usuario.id }); toast("Mensaje enviado"); hiloStaff(el, ninoId); } catch (err) { toast(err.message); }
  };
  el.querySelectorAll("[data-borrar]").forEach((b) => (b.onclick = async () => {
    if (!(await confirmar("¿Borrar este mensaje?", { si: "Borrar", peligro: true }))) return;
    try { await db.remove("mensajes", b.dataset.borrar); hiloStaff(el, ninoId); } catch (err) { toast(err.message); }
  }));
}

// =================== AUTORIZACIONES ===================
const chipEstado = (e) => (e === "aceptada" ? '<span class="chip verde">✓ Autorizada</span>' : e === "rechazada" ? '<span class="chip rojo">✗ No autorizada</span>' : '<span class="chip ambar">Pendiente</span>');

function detalleDatos(a) {
  const d = a.datos || {};
  const l = [];
  if (a.tipo === "recogida") l.push(`Persona: <b>${esc(d.nombre || "")}</b>`, `DNI: ${esc(d.dni || "")}`, `Parentesco: ${esc(d.parentesco || "")}`, `Del ${esc(fechaCorta(d.desde || hoyISO()))} al ${esc(fechaCorta(d.hasta || d.desde || hoyISO()))}`);
  if (a.tipo === "medicacion") l.push(`Medicamento: <b>${esc(d.medicamento || "")}</b>`, `Dosis: ${esc(d.dosis || "")}`, `Horario: ${esc(d.horario || "")}`, `Del ${esc(fechaCorta(d.desde || hoyISO()))} al ${esc(fechaCorta(d.hasta || d.desde || hoyISO()))}`);
  if (a.tipo === "excursion") { if (d.fecha) l.push(`Fecha: ${esc(fechaCorta(d.fecha))}`); if (d.lugar) l.push(`Lugar: ${esc(d.lugar)}`); }
  return l.length ? `<div class="peq" style="margin:.4rem 0">${l.join("<br>")}</div>` : "";
}
function firmaInfo(a) {
  if (!a.firma) return "";
  return `<div class="peq suave" style="margin-top:.5rem">Firmado por ${esc(a.firmante_nombre || "")} · ${esc(cuando(a.respondida_en))}</div><img class="firma-img" src="${esc(a.firma)}" alt="Firma">`;
}
function tarjetaAut(a, { firmar = false, nino = "" } = {}) {
  const t = TIPOS_AUT[a.tipo] || { e: "📝", t: a.tipo };
  return `<div class="tarjeta" ${a.estado === "pendiente" && firmar ? 'style="border-left:5px solid var(--aviso)"' : ""}>
    <div class="tarjeta-cab"><span class="chip">${t.e} ${esc(t.t)}</span>${chipEstado(a.estado)}</div>
    <b>${esc(a.titulo)}</b>${nino ? `<div class="suave peq">${esc(nino)}</div>` : ""}
    ${a.descripcion ? `<p class="peq cuerpo-texto" style="margin:.4rem 0 0">${esc(a.descripcion)}</p>` : ""}
    ${detalleDatos(a)}${firmaInfo(a)}
    ${firmar && a.estado === "pendiente" ? `<button class="btn bloque" data-firmar="${a.id}" style="margin-top:.6rem">${icono("firma")} Leer y firmar</button>` : ""}</div>`;
}

async function autorizaciones(el) {
  if (db.esStaff()) return autStaff(el);
  const n = ctx.nino;
  if (!n) { el.innerHTML = vacio("✍️", "Sin niño vinculado."); return; }
  const lista = await db.select("autorizaciones", { nino_id: n.id }, { orden: "creado_en", desc: true });
  const pend = lista.filter((a) => a.estado === "pendiente");
  const resto = lista.filter((a) => a.estado !== "pendiente");
  el.innerHTML = `<h1>Autorizaciones</h1>
    <div class="fila-btns" style="margin-bottom:1rem"><button class="btn sec" data-nueva="recogida">🚸 Autorizar recogida</button><button class="btn sec" data-nueva="medicacion">💊 Autorizar medicación</button></div>
    ${pend.length ? `<div class="seccion-titulo">Pendientes de tu firma</div>${pend.map((a) => tarjetaAut(a, { firmar: true })).join("")}` : ""}
    <div class="seccion-titulo">Historial</div>${resto.length ? resto.map((a) => tarjetaAut(a)).join("") : vacio("📄", "Aún no hay autorizaciones firmadas.")}`;
  el.querySelectorAll("[data-firmar]").forEach((b) => (b.onclick = () => firmar(lista.find((a) => a.id === b.dataset.firmar), () => autorizaciones(el))));
  el.querySelectorAll("[data-nueva]").forEach((b) => (b.onclick = () => nuevaFamilia(b.dataset.nueva, n, () => autorizaciones(el))));
}

function firmar(a, listo) {
  const m = modal("Firmar autorización", `<div class="tarjeta" style="box-shadow:none"><b>${esc(a.titulo)}</b>${a.descripcion ? `<p class="peq cuerpo-texto" style="margin:.4rem 0 0">${esc(a.descripcion)}</p>` : ""}${detalleDatos(a)}</div>
    <label>Nombre y apellidos de quien firma</label><input type="text" data-nombre value="${esc(db.usuario.nombre)}" maxlength="100">
    <label>Firma</label>${firmaHTML}
    <label class="check"><input type="checkbox" data-acepto> He leído la autorización y la firmo como madre, padre o tutor/a legal.</label>
    <p class="error" data-err></p>
    <div class="fila-btns"><button class="btn borde" data-r="no">No autorizo</button><button class="btn verde" data-r="si">${icono("check")} Autorizo</button></div>`);
  const pad = activarFirma(m.el);
  m.el.querySelectorAll("[data-r]").forEach((b) => (b.onclick = async () => {
    const err = m.el.querySelector("[data-err]");
    const nombre = m.el.querySelector("[data-nombre]").value.trim();
    if (!nombre) return (err.textContent = "Escribe tu nombre.");
    if (pad.vacia()) return (err.textContent = "Firma en el recuadro.");
    if (!m.el.querySelector("[data-acepto]").checked) return (err.textContent = "Marca la casilla de confirmación.");
    try {
      await db.rpc("firmar_autorizacion", { p_id: a.id, p_aceptar: b.dataset.r === "si", p_firma: pad.imagen(), p_nombre: nombre });
      m.cerrar(); toast(b.dataset.r === "si" ? "Autorización firmada" : "Respuesta enviada"); listo();
    } catch (e) { err.textContent = e.message; }
  }));
}

function nuevaFamilia(tipo, n, listo) {
  const hoy = hoyISO();
  const campos = tipo === "recogida"
    ? `<label>Nombre y apellidos de quien recoge</label><input name="nombre" type="text" required maxlength="100">
       <div class="dos-col"><div><label>DNI/NIE</label><input name="dni" type="text" required maxlength="15"></div><div><label>Parentesco</label><input name="parentesco" type="text" placeholder="Abuela, tío…" maxlength="40"></div></div>
       <p class="ayuda">La guardería le pedirá el DNI al recoger.</p>`
    : `<label>Medicamento</label><input name="medicamento" type="text" required maxlength="100">
       <div class="dos-col"><div><label>Dosis</label><input name="dosis" type="text" required maxlength="60" placeholder="Ej.: 5 ml"></div><div><label>Hora</label><input name="horario" type="text" required maxlength="60" placeholder="Ej.: 13:00"></div></div>
       <p class="ayuda">Trae el medicamento con su nombre y, si la guardería lo pide, la receta del pediatra.</p>`;
  const m = modal(tipo === "recogida" ? "Autorizar recogida" : "Autorizar medicación", `<form>
    <p class="suave peq">Para ${esc(n.nombre)}</p>${campos}
    <div class="dos-col"><div><label>Desde</label><input name="desde" type="date" value="${hoy}" min="${hoy}" required></div><div><label>Hasta</label><input name="hasta" type="date" value="${hoy}" min="${hoy}" required></div></div>
    <label>Tu nombre (quien firma)</label><input name="firmante" type="text" required value="${esc(db.usuario.nombre)}" maxlength="100">
    <label>Firma</label>${firmaHTML}
    <p class="error" data-err></p><button class="btn bloque verde" type="submit">${icono("firma")} Firmar y enviar</button></form>`);
  const pad = activarFirma(m.el);
  const f = m.el.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    const err = f.querySelector("[data-err]");
    if (d.hasta < d.desde) return (err.textContent = "La fecha «hasta» no puede ser anterior.");
    if (pad.vacia()) return (err.textContent = "Firma en el recuadro.");
    const { firmante, ...datos } = d;
    const titulo = tipo === "recogida" ? `Recogida: ${d.nombre}${d.parentesco ? " (" + d.parentesco.toLowerCase() + ")" : ""}` : `Medicación: ${d.medicamento}`;
    try {
      await db.rpc("solicitar_autorizacion", { p_nino: n.id, p_tipo: tipo, p_titulo: titulo, p_datos: datos, p_firma: pad.imagen(), p_nombre: firmante });
      m.cerrar(); toast("Enviado a la guardería"); listo();
    } catch (e2) { err.textContent = e2.message; }
  };
}

async function autStaff(el) {
  const lista = await db.select("autorizaciones", {}, { orden: "creado_en", desc: true });
  let tab = "pend";
  const pintar = () => {
    const vis = lista.filter((a) => (tab === "pend" ? a.estado === "pendiente" : tab === "fam" ? a.origen === "familia" : a.estado !== "pendiente" && a.origen !== "familia"));
    el.innerHTML = `<h1>Autorizaciones</h1>
      <div class="pestanas"><button data-t="pend" class="${tab === "pend" ? "sel" : ""}">Pendientes (${lista.filter((a) => a.estado === "pendiente").length})</button>
      <button data-t="fam" class="${tab === "fam" ? "sel" : ""}">De familias</button><button data-t="hecho" class="${tab === "hecho" ? "sel" : ""}">Respondidas</button></div>
      <button class="btn bloque" data-nueva style="margin-bottom:1rem">${icono("mas_")} Pedir autorización a las familias</button>
      ${vis.length ? vis.map((a) => tarjetaAut(a, { nino: ctx.nombreNino(a.nino_id) })).join("") : vacio("✅", "No hay nada aquí.")}`;
    el.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; pintar(); }));
    el.querySelector("[data-nueva]").onclick = () => nuevaStaff(() => autStaff(el));
  };
  pintar();
}

function nuevaStaff(listo) {
  const m = modal("Pedir autorización", `<form>
    <label>Tipo</label><select name="tipo"><option value="excursion">🚌 Excursión</option><option value="imagen">📷 Uso de fotos</option></select>
    <label>Título</label><input name="titulo" type="text" required maxlength="120" placeholder="Ej.: Visita a la granja escuela">
    <label>Explicación para las familias</label><textarea name="descripcion" maxlength="2000" required></textarea>
    <div class="dos-col"><div><label>Fecha (excursión)</label><input name="fecha" type="date"></div><div><label>Lugar</label><input name="lugar" type="text" maxlength="100"></div></div>
    <label>¿A quién?</label><select name="para">${ctx.clases.map((c) => `<option value="c:${c.id}">Toda la clase ${esc(c.nombre)}</option>`).join("")}${ctx.ninos.map((n) => `<option value="n:${n.id}">Solo ${esc(n.nombre)} ${esc(n.apellidos || "")}</option>`).join("")}</select>
    <p class="error" data-err></p><button class="btn bloque" type="submit">Enviar a firmar</button></form>`);
  const f = m.el.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    const [k, id] = d.para.split(":");
    const ninos = k === "c" ? ctx.ninos.filter((n) => n.clase_id === id) : ctx.ninos.filter((n) => n.id === id);
    if (!ninos.length) return (f.querySelector("[data-err]").textContent = "No hay niños en ese grupo.");
    const datos = {};
    if (d.fecha) datos.fecha = d.fecha;
    if (d.lugar) datos.lugar = d.lugar;
    try {
      await db.insert("autorizaciones", ninos.map((n) => ({ nino_id: n.id, tipo: d.tipo, titulo: d.titulo, descripcion: d.descripcion, datos, estado: "pendiente", origen: "guarderia", autor_id: db.usuario.id })));
      m.cerrar(); toast(`Enviada a ${ninos.length} ${ninos.length === 1 ? "familia" : "familias"}`); listo();
    } catch (err) { f.querySelector("[data-err]").textContent = err.message; }
  };
}

// =================== PAGOS ===================
async function pagos(el) {
  const staff = db.esStaff();
  const filtro = staff ? {} : { nino_id: ctx.nino?.id || "-" };
  const lista = await db.select("pagos", filtro, { orden: "mes", desc: true });
  const pendiente = lista.filter((p) => p.estado === "pendiente").reduce((s, p) => s + Number(p.importe || 0), 0);
  let soloPend = false;
  const pintar = () => {
    const vis = lista.filter((p) => !soloPend || p.estado === "pendiente");
    const porMes = {};
    vis.forEach((p) => (porMes[p.mes] ||= []).push(p));
    el.innerHTML = `<h1>Pagos</h1>
      <div class="tarjeta ${pendiente ? "" : "destacada"}" style="${pendiente ? "border-left:5px solid var(--aviso)" : ""}"><div class="suave peq">${staff ? "Pendiente de cobro" : "Pendiente de pago"}</div><b style="font-size:1.6rem">${euros(pendiente)}</b>
      ${!staff ? `<p class="peq ${pendiente ? "suave" : ""}" style="margin:.3rem 0 0">${pendiente ? "Paga por los medios habituales de la guardería. Aquí verás el recibo cuando se registre." : "¡Estás al día! 🎉"}</p>` : ""}</div>
      ${staff ? `<div class="fila-btns" style="margin-bottom:.8rem">${db.esDireccion() ? `<button class="btn" data-nuevo>${icono("mas_")} Crear cobro</button>` : ""}<button class="btn ${soloPend ? "" : "borde"}" data-pend>${soloPend ? "Ver todos" : "Solo pendientes"}</button></div>` : ""}
      ${Object.keys(porMes).length ? Object.entries(porMes).map(([mes, ps]) => `<div class="seccion-titulo">${esc(mesAnio(mes))}</div><div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${ps.map((p) => `
        <li class="fila" style="cursor:default"><span class="ico">${p.estado === "pagado" ? "✅" : "⏳"}</span><span class="cuerpo"><b>${esc(p.concepto)}${staff ? " · " + esc(ctx.nombreNino(p.nino_id)) : ""}</b>
        <span class="suave">${euros(p.importe)} · ${p.estado === "pagado" ? "Pagado" + (p.fecha_pago ? " el " + esc(fechaCorta(p.fecha_pago)) : "") : "Pendiente"}</span></span>
        ${p.recibo_path ? `<button class="btn sec peq" data-recibo="${p.id}">Recibo</button>` : ""}
        ${db.esDireccion() ? `<button class="btn-icono" data-editar="${p.id}" aria-label="Editar">${icono("lapiz")}</button>` : ""}</li>`).join("")}</ul></div>`).join("") : vacio("💶", "No hay pagos registrados.")}`;
    el.querySelectorAll("[data-recibo]").forEach((b) => (b.onclick = () => { const p = lista.find((x) => x.id === b.dataset.recibo); abrirArchivo("documentos", p.recibo_path, "recibo-" + p.mes + ".pdf").catch((e) => toast(e.message)); }));
    el.querySelectorAll("[data-editar]").forEach((b) => (b.onclick = () => editarPago(lista.find((x) => x.id === b.dataset.editar), () => pagos(el))));
    const n = el.querySelector("[data-nuevo]");
    if (n) n.onclick = () => nuevoPago(() => pagos(el));
    const pe = el.querySelector("[data-pend]");
    if (pe) pe.onclick = () => { soloPend = !soloPend; pintar(); };
  };
  pintar();
}

function nuevoPago(listo) {
  const mes = hoyISO().slice(0, 7);
  const m = modal("Crear cobro", `<form>
    <label>Concepto</label><input name="concepto" type="text" required maxlength="100" placeholder="Ej.: Mensualidad enero">
    <div class="dos-col"><div><label>Mes</label><input name="mes" type="month" value="${mes}" required></div><div><label>Importe (€)</label><input name="importe" type="number" min="0" step="0.01" required inputmode="decimal"></div></div>
    <label>¿A quién?</label><select name="para"><option value="todos">Todos los niños</option>${ctx.clases.map((c) => `<option value="c:${c.id}">Clase ${esc(c.nombre)}</option>`).join("")}${ctx.ninos.map((n) => `<option value="n:${n.id}">${esc(n.nombre)} ${esc(n.apellidos || "")}</option>`).join("")}</select>
    <p class="error" data-err></p><button class="btn bloque" type="submit">Crear</button></form>`);
  const f = m.el.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    const [k, id] = d.para.split(":");
    const ninos = d.para === "todos" ? ctx.ninos : k === "c" ? ctx.ninos.filter((n) => n.clase_id === id) : ctx.ninos.filter((n) => n.id === id);
    try {
      await db.insert("pagos", ninos.map((n) => ({ nino_id: n.id, concepto: d.concepto, mes: d.mes + "-01", importe: Number(d.importe), estado: "pendiente" })));
      m.cerrar(); toast("Cobro creado"); listo();
    } catch (err) { f.querySelector("[data-err]").textContent = err.message; }
  };
}

function editarPago(p, listo) {
  const m = modal("Editar pago", `<form><p><b>${esc(p.concepto)}</b> · ${esc(ctx.nombreNino(p.nino_id))}</p>
    <label>Importe (€)</label><input name="importe" type="number" min="0" step="0.01" value="${esc(p.importe)}" required>
    <label>Estado</label><select name="estado"><option value="pendiente" ${p.estado === "pendiente" ? "selected" : ""}>Pendiente</option><option value="pagado" ${p.estado === "pagado" ? "selected" : ""}>Pagado</option></select>
    <label>Fecha de pago</label><input name="fecha_pago" type="date" value="${esc(p.fecha_pago || hoyISO())}">
    <label>Recibo (PDF o imagen)</label><input type="file" data-recibo accept="application/pdf,image/*">${p.recibo_path ? '<p class="ayuda">Ya tiene recibo. Si subes otro, se sustituye.</p>' : ""}
    <p class="error" data-err></p>
    <div class="fila-btns"><button type="button" class="btn borde" data-borrar style="color:var(--peligro)">Borrar</button><button class="btn" type="submit">Guardar</button></div></form>`);
  const f = m.el.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    try {
      const cambios = { importe: Number(d.importe), estado: d.estado, fecha_pago: d.estado === "pagado" ? d.fecha_pago || hoyISO() : null };
      const file = f.querySelector("[data-recibo]").files[0];
      if (file) cambios.recibo_path = await db.subir("documentos", file, file.name);
      await db.update("pagos", p.id, cambios);
      m.cerrar(); toast("Guardado"); listo();
    } catch (err) { f.querySelector("[data-err]").textContent = err.message; }
  };
  f.querySelector("[data-borrar]").onclick = async () => {
    if (!(await confirmar("¿Borrar este pago?", { si: "Borrar", peligro: true }))) return;
    try { await db.remove("pagos", p.id); m.cerrar(); listo(); } catch (err) { toast(err.message); }
  };
}

// =================== DOCUMENTOS ===================
async function documentos(el) {
  const lista = await db.select("documentos", {}, { orden: "creado_en", desc: true });
  el.innerHTML = `<h1>Documentos</h1>
    ${db.esStaff() ? `<button class="btn bloque" data-nuevo style="margin-bottom:1rem">${icono("mas_")} Subir documento</button>` : ""}
    <div class="tarjeta" style="padding:.3rem 1rem">${lista.length ? `<ul class="lista">${lista.map((d) => `<li class="fila" style="cursor:default"><span class="ico">${icono("doc")}</span>
      <span class="cuerpo"><b>${esc(d.titulo)}</b><span class="suave">${esc(d.descripcion || "")}${d.nino_id ? " · Solo " + esc(ctx.nombreNino(d.nino_id)) : d.clase_id ? " · Clase " + esc(ctx.clases.find((c) => c.id === d.clase_id)?.nombre || "") : ""}</span></span>
      <button class="btn sec peq" data-abrir="${d.id}">${icono("descarga")}</button>${db.esStaff() ? `<button class="btn-icono" data-borrar="${d.id}" aria-label="Borrar">${icono("basura")}</button>` : ""}</li>`).join("")}</ul>` : vacio("📂", "No hay documentos todavía.")}</div>`;
  el.querySelectorAll("[data-abrir]").forEach((b) => (b.onclick = () => { const d = lista.find((x) => x.id === b.dataset.abrir); abrirArchivo("documentos", d.path, d.nombre_archivo || "documento.pdf").catch((e) => toast(e.message)); }));
  el.querySelectorAll("[data-borrar]").forEach((b) => (b.onclick = async () => {
    if (!(await confirmar("¿Borrar este documento?", { si: "Borrar", peligro: true }))) return;
    try { await db.remove("documentos", b.dataset.borrar); documentos(el); } catch (e) { toast(e.message); }
  }));
  const n = el.querySelector("[data-nuevo]");
  if (n) n.onclick = () => {
    const m = modal("Subir documento", `<form><label>Título</label><input name="titulo" type="text" required maxlength="120">
      <label>Descripción (opcional)</label><input name="descripcion" type="text" maxlength="200">
      <label>Archivo (PDF o imagen, máx. 10 MB)</label><input type="file" data-file accept="application/pdf,image/*" required>
      <label>¿Para quién?</label><select name="para"><option value="">Todas las familias</option>${ctx.clases.map((c) => `<option value="c:${c.id}">Clase ${esc(c.nombre)}</option>`).join("")}${ctx.ninos.map((x) => `<option value="n:${x.id}">Solo familia de ${esc(x.nombre)}</option>`).join("")}</select>
      <p class="error" data-err></p><button class="btn bloque" type="submit">Subir</button></form>`);
    const f = m.el.querySelector("form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(f);
      const file = f.querySelector("[data-file]").files[0];
      const err = f.querySelector("[data-err]");
      if (!file) return (err.textContent = "Elige un archivo.");
      if (file.size > 10 * 1024 * 1024) return (err.textContent = "El archivo supera 10 MB.");
      const [k, id] = (d.para || ":").split(":");
      try {
        const path = await db.subir("documentos", file, file.name);
        await db.insert("documentos", { titulo: d.titulo, descripcion: d.descripcion, path, nombre_archivo: file.name, clase_id: k === "c" ? id : null, nino_id: k === "n" ? id : null });
        m.cerrar(); toast("Documento subido"); documentos(el);
      } catch (e2) { err.textContent = e2.message; }
    };
  };
}

// =================== SALUD ===================
const TIPO_SALUD = { fiebre: "🌡️ Fiebre", medicacion_dada: "💊 Medicación dada", golpe: "🩹 Golpe o caída", otro: "🩺 Otro" };

async function salud(el) {
  const staff = db.esStaff();
  const n = ctx.nino;
  if (!staff && !n) { el.innerHTML = vacio("🩺", "Sin niño vinculado."); return; }
  const f = staff ? {} : { nino_id: n.id };
  const [avisos, vacunas, meds] = await Promise.all([
    db.select("salud_avisos", f, { orden: "creado_en", desc: true, limite: 40 }),
    db.select("vacunas", f, { orden: "fecha", desc: true }),
    db.select("autorizaciones", { ...f, tipo: "medicacion", estado: "aceptada" }, { orden: "creado_en", desc: true }),
  ]);
  const hoy = hoyISO();
  const activas = meds.filter((a) => !a.datos?.hasta || a.datos.hasta >= hoy);
  const nom = (id) => (staff ? " · " + esc(ctx.nombreNino(id)) : "");
  el.innerHTML = `<h1>Salud</h1>
    ${staff ? `<div class="fila-btns" style="margin-bottom:1rem"><button class="btn rojo" data-aviso>🌡️ Registrar aviso</button><button class="btn sec" data-vacuna>💉 Añadir vacuna</button></div>`
      : `<button class="btn sec bloque" data-med style="margin-bottom:1rem">💊 Autorizar medicación</button>`}
    <div class="seccion-titulo">Medicación autorizada</div>
    ${activas.length ? activas.map((a) => `<div class="tarjeta"><b>💊 ${esc(a.datos.medicamento)}${nom(a.nino_id)}</b><div class="peq">${esc(a.datos.dosis || "")} · ${esc(a.datos.horario || "")}</div><div class="peq suave">Del ${esc(fechaCorta(a.datos.desde || hoy))} al ${esc(fechaCorta(a.datos.hasta || hoy))} · firmado por ${esc(a.firmante_nombre || "")}</div></div>`).join("") : `<div class="tarjeta suave peq">No hay medicación autorizada en curso.</div>`}
    <div class="seccion-titulo">Avisos de salud</div>
    ${avisos.length ? avisos.map((s) => `<div class="tarjeta" ${s.tipo === "fiebre" ? 'style="border-left:5px solid var(--peligro)"' : ""}>
      <div class="tarjeta-cab"><b>${TIPO_SALUD[s.tipo] || s.tipo}${nom(s.nino_id)}</b><span class="suave peq">${esc(fechaCorta(s.fecha))} ${esc((s.hora || "").slice(0, 5))}</span></div>
      ${s.temperatura ? `<div><b>${esc(String(s.temperatura).replace(".", ","))} ºC</b></div>` : ""}${s.descripcion ? `<div class="peq">${esc(s.descripcion)}</div>` : ""}${s.accion ? `<div class="peq suave">➜ ${esc(s.accion)}</div>` : ""}</div>`).join("") : `<div class="tarjeta suave peq">Sin avisos de salud. 💚</div>`}
    <div class="seccion-titulo">Vacunas</div>
    <div class="tarjeta" style="padding:.3rem 1rem">${vacunas.length ? `<ul class="lista">${vacunas.map((v) => `<li class="fila" style="cursor:default"><span class="ico">💉</span><span class="cuerpo"><b>${esc(v.vacuna)}${nom(v.nino_id)}</b><span class="suave">${v.fecha ? "Puesta el " + esc(fechaCorta(v.fecha)) : ""}${v.proxima ? " · Próxima: " + esc(fechaCorta(v.proxima)) : ""}${v.notas ? " · " + esc(v.notas) : ""}</span></span>${staff ? `<button class="btn-icono" data-bv="${v.id}" aria-label="Borrar">${icono("basura")}</button>` : ""}</li>`).join("")}</ul>` : `<p class="suave peq">Sin vacunas registradas.${staff ? "" : " Si quieres que la guardería las tenga, enséñales la cartilla."}</p>`}</div>`;

  const med = el.querySelector("[data-med]");
  if (med) med.onclick = () => nuevaFamilia("medicacion", n, () => salud(el));
  el.querySelectorAll("[data-bv]").forEach((b) => (b.onclick = async () => { if (await confirmar("¿Borrar esta vacuna?", { si: "Borrar", peligro: true })) { await db.remove("vacunas", b.dataset.bv).catch((e) => toast(e.message)); salud(el); } }));
  const opNinos = ctx.ninos.map((x) => `<option value="${x.id}">${esc(x.nombre)} ${esc(x.apellidos || "")}</option>`).join("");
  const av = el.querySelector("[data-aviso]");
  if (av) av.onclick = () => {
    const m = modal("Aviso de salud", `<form><label>Niño</label><select name="nino_id">${opNinos}</select>
      <label>Tipo</label><select name="tipo">${Object.entries(TIPO_SALUD).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
      <div class="dos-col"><div><label>Hora</label><input name="hora" type="time" value="${new Date().toTimeString().slice(0, 5)}" required></div><div><label>Temperatura (ºC)</label><input name="temperatura" type="number" step="0.1" min="34" max="43" inputmode="decimal"></div></div>
      <label>¿Qué ha pasado?</label><textarea name="descripcion" maxlength="1000" style="min-height:70px"></textarea>
      <label>¿Qué habéis hecho?</label><input name="accion" type="text" maxlength="200" placeholder="Ej.: Avisada la familia por teléfono">
      <p class="error" data-err></p><button class="btn bloque rojo" type="submit">Guardar y avisar a la familia</button></form>`);
    const fm = m.el.querySelector("form");
    fm.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(fm);
      try {
        await db.insert("salud_avisos", { nino_id: d.nino_id, tipo: d.tipo, fecha: hoyISO(), hora: d.hora, temperatura: d.temperatura ? Number(d.temperatura) : null, descripcion: d.descripcion, accion: d.accion, autor_id: db.usuario.id });
        m.cerrar(); toast("Aviso registrado"); salud(el);
      } catch (err) { fm.querySelector("[data-err]").textContent = err.message; }
    };
  };
  const vc = el.querySelector("[data-vacuna]");
  if (vc) vc.onclick = () => {
    const m = modal("Añadir vacuna", `<form><label>Niño</label><select name="nino_id">${opNinos}</select>
      <label>Vacuna</label><input name="vacuna" type="text" required maxlength="100">
      <div class="dos-col"><div><label>Fecha</label><input name="fecha" type="date"></div><div><label>Próxima dosis</label><input name="proxima" type="date"></div></div>
      <label>Notas</label><input name="notas" type="text" maxlength="200">
      <p class="error" data-err></p><button class="btn bloque" type="submit">Guardar</button></form>`);
    const fm = m.el.querySelector("form");
    fm.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(fm);
      try { await db.insert("vacunas", { nino_id: d.nino_id, vacuna: d.vacuna, fecha: d.fecha || null, proxima: d.proxima || null, notas: d.notas }); m.cerrar(); salud(el); }
      catch (err) { fm.querySelector("[data-err]").textContent = err.message; }
    };
  };
}

// =================== AJUSTES ===================
async function ajustes(el) {
  const permiso = permisoPush();
  el.innerHTML = `<h1>Ajustes</h1>
    <div class="tarjeta"><h3>🔔 Notificaciones</h3>
      <p class="peq suave">Te avisamos de avisos nuevos, mensajes de la profe y del calendario (el día antes a las 20:00).</p>
      ${permiso === "granted" ? '<p class="chip verde">✓ Activadas en este móvil</p>' : ""}
      ${permiso === "denied" ? '<p class="error">Las has bloqueado. Actívalas en los ajustes del navegador para esta web.</p>' : ""}
      <button class="btn bloque ${permiso === "granted" ? "borde" : ""}" data-push>${permiso === "granted" ? "Volver a registrar este móvil" : "Activar notificaciones"}</button>
      ${esIOS() && !estaInstalada() ? '<p class="ayuda">En iPhone: primero instala la app (abajo) y ábrela desde la pantalla de inicio.</p>' : ""}
      ${db.demo ? '<p class="ayuda">En la demo las notificaciones salen en este navegador cuando otra pestaña publica un aviso o un mensaje.</p>' : ""}
    </div>
    <div class="tarjeta"><h3>📱 Instalar la app</h3>
      ${estaInstalada() ? '<p class="chip verde">✓ Ya está instalada</p>' : puedeInstalar() ? `<button class="btn bloque sec" data-instalar>${icono("instalar")} Instalar en este móvil</button>`
        : esIOS() ? '<p class="peq">En Safari pulsa <b>Compartir</b> (cuadrado con flecha) → <b>Añadir a pantalla de inicio</b>.</p>'
        : '<p class="peq">Abre el menú del navegador (⋮) → <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</p>'}</div>
    <div class="tarjeta"><h3>👤 Tu cuenta</h3><p class="peq"><b>${esc(db.usuario.nombre)}</b><br><span class="suave">${esc(db.usuario.email)}</span></p>
      ${db.demo ? "" : `<button class="btn borde bloque" data-pass style="margin-bottom:.6rem">Cambiar contraseña</button>`}
      <button class="btn borde bloque" data-salir>${icono("salir")} Cerrar sesión</button></div>
    <div class="tarjeta"><h3>🔒 Privacidad</h3><p class="peq suave">Solo ves la información de tu peque y los avisos de su clase. Las fotos son privadas: no tienen enlace público y cada familia solo ve aquellas en las que sale su hijo/a con permiso firmado.</p></div>`;
  el.querySelector("[data-push]").onclick = async () => { try { await activarPush(); toast("Notificaciones activadas"); ajustes(el); } catch (e) { toast(e.message, 5000); } };
  const ins = el.querySelector("[data-instalar]");
  if (ins) ins.onclick = async () => { if (await instalar()) toast("¡Instalada!"); ajustes(el); };
  el.querySelector("[data-salir]").onclick = async () => { await db.salir(); location.hash = ""; location.reload(); };
  const ps = el.querySelector("[data-pass]");
  if (ps) ps.onclick = () => {
    const m = modal("Cambiar contraseña", `<form><label>Nueva contraseña (mín. 8)</label><input type="password" name="p" minlength="8" required autocomplete="new-password"><p class="error" data-err></p><button class="btn bloque">Guardar</button></form>`);
    m.el.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try { await db.cambiarPass(e.target.p.value); m.cerrar(); toast("Contraseña cambiada"); } catch (err) { m.el.querySelector("[data-err]").textContent = err.message; }
    };
  };
  if (!pushSoportado() && !esIOS()) el.querySelector("[data-push]").disabled = true;
}

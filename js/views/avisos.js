/* AVISOS Y ANUNCIOS: circulares con confirmación de lectura. */
import { db } from "../data.js";
import { ctx, ir } from "../app.js";
import { esc, icono, cuando, toast, modal, confirmar, datosForm, vacio } from "../ui.js";
import { nombreUsuario, usuarios, abrirArchivo } from "../comun.js";

export default async function avisos(main, sub) {
  if (sub && sub !== "nuevo") return detalle(main, sub);
  const lista = await db.select("avisos", {}, { orden: "publicado_en", desc: true });
  const leidos = db.esStaff() ? [] : await db.select("lecturas_avisos", { usuario_id: db.usuario.id });
  const setLeidos = new Set(leidos.map((l) => l.aviso_id));
  let filtro = "todos";

  const pintarLista = () => {
    const vis = lista.filter((a) => filtro === "todos" || (filtro === "sin" ? !setLeidos.has(a.id) : a.urgente));
    const sinLeer = lista.filter((a) => !setLeidos.has(a.id)).length;
    main.innerHTML = `<h1>Avisos</h1>
      <div class="pestanas">
        <button data-f="todos" class="${filtro === "todos" ? "sel" : ""}">Todos</button>
        ${db.esStaff() ? "" : `<button data-f="sin" class="${filtro === "sin" ? "sel" : ""}">Sin leer${sinLeer ? ` (${sinLeer})` : ""}</button>`}
        <button data-f="urg" class="${filtro === "urg" ? "sel" : ""}">Urgentes</button>
      </div>
      <div class="tarjeta" style="padding:.3rem 1rem">${vis.length ? `<ul class="lista">${vis.map((a) => fila(a, setLeidos)).join("")}</ul>` : vacio("📭", filtro === "sin" ? "¡Lo tienes todo leído!" : "No hay avisos todavía.")}</div>
      ${db.esStaff() ? `<button class="fab" data-nuevo aria-label="Nuevo aviso">${icono("mas_")}</button>` : ""}`;
    main.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { filtro = b.dataset.f; pintarLista(); }));
    const n = main.querySelector("[data-nuevo]");
    if (n) n.onclick = () => formAviso();
  };
  pintarLista();
  if (sub === "nuevo" && db.esStaff()) formAviso();
}

function fila(a, setLeidos) {
  const clase = a.clase_id ? ctx.clases.find((c) => c.id === a.clase_id)?.nombre || "Clase" : "Toda la guardería";
  const sinLeer = !db.esStaff() && !setLeidos.has(a.id);
  return `<li><a class="fila" href="#/avisos/${a.id}">
    <span class="ico" style="${a.urgente ? "background:#FCE3E1;color:#A82E2E" : ""}">${a.urgente ? "🚨" : "📣"}</span>
    <span class="cuerpo"><b>${esc(a.titulo)}</b><span class="suave">${esc(cuando(a.publicado_en))} · ${esc(clase)}</span></span>
    ${sinLeer ? '<span class="punto" aria-label="Sin leer"></span>' : ""}</a></li>`;
}

async function detalle(main, id) {
  const a = await db.uno("avisos", id);
  if (!a) { main.innerHTML = vacio("🔍", "Este aviso ya no está disponible."); return; }
  const autor = await nombreUsuario(a.autor_id);
  const clase = a.clase_id ? ctx.clases.find((c) => c.id === a.clase_id)?.nombre || "Clase" : "Toda la guardería";
  let html = `<button class="btn borde peq" data-volver>${icono("atras")} Avisos</button>
    <article class="tarjeta ${a.urgente ? "urgente" : ""}" style="margin-top:.8rem">
      <div class="fila-btns" style="gap:.35rem;margin-bottom:.5rem">${a.urgente ? '<span class="chip rojo">🚨 Urgente</span>' : ""}<span class="chip">${esc(clase)}</span></div>
      <h2>${esc(a.titulo)}</h2>
      <p class="suave peq">${esc(cuando(a.publicado_en))}${autor ? " · " + esc(autor) : ""}</p>
      <div class="cuerpo-texto">${esc(a.cuerpo)}</div>
      ${a.adjunto_path ? `<button class="btn sec peq" style="margin-top:.9rem" data-adjunto>${icono("descarga")} Ver adjunto</button>` : ""}
    </article>`;

  if (db.esStaff()) {
    html += await panelLecturas(a);
    html += `<button class="btn borde bloque" data-borrar style="color:var(--peligro)">${icono("basura")} Borrar aviso</button>`;
  } else {
    const [lect] = await db.select("lecturas_avisos", { aviso_id: id, usuario_id: db.usuario.id });
    html += lect
      ? `<div class="tarjeta" style="text-align:center;background:#DDF2E7;border-color:#BFE5D0"><b style="color:#22704A">✓ Leído</b><div class="peq suave">${esc(cuando(lect.leido_en))}</div></div>`
      : `<button class="btn verde bloque" data-leido style="min-height:56px;font-size:1.05rem">${icono("check")} Marcar como leído</button>
         <p class="ayuda" style="text-align:center">La guardería verá que lo has leído.</p>`;
  }
  main.innerHTML = html;
  main.querySelector("[data-volver]").onclick = () => ir("avisos");
  const adj = main.querySelector("[data-adjunto]");
  if (adj) adj.onclick = () => abrirArchivo("documentos", a.adjunto_path, "adjunto").catch((e) => toast(e.message));
  const btn = main.querySelector("[data-leido]");
  if (btn) btn.onclick = async () => {
    btn.disabled = true;
    try { await db.rpc("marcar_leido", { p_aviso: id }); toast("¡Gracias! Marcado como leído"); detalle(main, id); }
    catch (e) { toast(e.message); btn.disabled = false; }
  };
  const borrar = main.querySelector("[data-borrar]");
  if (borrar) borrar.onclick = async () => {
    if (!(await confirmar("Se borrará el aviso para todas las familias.", { si: "Borrar", peligro: true }))) return;
    try { await db.remove("avisos", id); toast("Aviso borrado"); ir("avisos"); } catch (e) { toast(e.message); }
  };
}

// Quién lo ha leído y quién no
async function panelLecturas(a) {
  const [lecturas, familias, todos] = await Promise.all([db.select("lecturas_avisos", { aviso_id: a.id }), db.select("familias"), usuarios()]);
  const ninosDest = ctx.ninos.filter((n) => !a.clase_id || n.clase_id === a.clase_id);
  const filas = [];
  ninosDest.forEach((n) => {
    familias.filter((f) => f.nino_id === n.id).forEach((f) => {
      const u = todos.find((x) => x.id === f.usuario_id);
      if (!u) return;
      const l = lecturas.find((x) => x.usuario_id === u.id);
      filas.push({ u, n, f, l });
    });
  });
  const leidos = filas.filter((x) => x.l).length;
  const pct = filas.length ? Math.round((leidos / filas.length) * 100) : 0;
  filas.sort((x, y) => (x.l ? 1 : 0) - (y.l ? 1 : 0));
  return `<div class="tarjeta"><div class="tarjeta-cab"><h3>👀 Lecturas</h3><b>${leidos}/${filas.length}</b></div>
    <div class="barra-prog"><i style="width:${pct}%"></i></div>
    <ul class="lista">${filas.map(({ u, n, f, l }) => `<li class="fila" style="cursor:default"><span class="cuerpo"><b>${esc(u.nombre)}</b><span class="suave">${esc(f.parentesco || "Familia")} de ${esc(n.nombre)}</span></span>
      ${l ? `<span class="chip verde">✓ ${esc(cuando(l.leido_en))}</span>` : '<span class="chip ambar">Sin leer</span>'}</li>`).join("") || '<li class="suave">No hay familias en este grupo.</li>'}</ul></div>`;
}

function formAviso() {
  const m = modal("Nuevo aviso", `<form id="f-aviso">
    <label for="av-t">Título</label><input id="av-t" name="titulo" type="text" maxlength="120" required placeholder="Ej.: Mañana, excursión al parque">
    <label for="av-c">Texto</label><textarea id="av-c" name="cuerpo" maxlength="4000" required placeholder="Escribe el aviso para las familias"></textarea>
    <label for="av-d">¿Para quién?</label>
    <select id="av-d" name="clase_id"><option value="">Toda la guardería</option>${ctx.clases.map((c) => `<option value="${c.id}">Clase: ${esc(c.nombre)}</option>`).join("")}</select>
    <label class="check"><input type="checkbox" name="urgente"> <span><b>Urgente</b><br><span class="suave peq">Sale destacado en rojo arriba del todo en el inicio.</span></span></label>
    <label for="av-f">Adjunto (opcional, PDF o imagen)</label><input id="av-f" type="file" accept="application/pdf,image/*">
    <p class="error" id="av-err"></p>
    <button class="btn bloque" type="submit">${icono("avisos")} Publicar y avisar</button>
    <p class="ayuda" style="text-align:center">Las familias recibirán una notificación en el móvil.</p></form>`);
  const f = m.el.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = datosForm(f);
    if (!d.titulo || !d.cuerpo) return (m.el.querySelector("#av-err").textContent = "Pon título y texto.");
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      const file = f.querySelector("#av-f").files[0];
      let adjunto_path = null;
      if (file) {
        if (file.size > 10 * 1024 * 1024) throw new Error("El adjunto supera 10 MB.");
        adjunto_path = await db.subir("documentos", file, file.name);
      }
      await db.insert("avisos", { titulo: d.titulo, cuerpo: d.cuerpo, clase_id: d.clase_id || null, urgente: d.urgente, adjunto_path, autor_id: db.usuario.id });
      m.cerrar(); toast("Aviso publicado");
      ir("avisos"); window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) { m.el.querySelector("#av-err").textContent = err.message; btn.disabled = false; }
  };
}

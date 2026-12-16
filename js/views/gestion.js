/* GESTIÓN (solo dirección): clases, niños y usuarios (familias y profesoras). */
import { db } from "../data.js";
import { ctx, ir } from "../app.js";
import { esc, icono, toast, modal, confirmar, datosForm, vacio, avatar, edad } from "../ui.js";
import { limpiarCache } from "../comun.js";

let tab = "ninos";

export default async function gestion(main) {
  if (!db.esDireccion()) return ir("mas");
  const [usuarios, familias] = await Promise.all([db.select("usuarios", {}, { orden: "nombre" }), db.select("familias")]);
  const ninosTodos = await db.select("ninos", {}, { orden: "nombre" });
  const recargar = async () => { limpiarCache(); ctx.clases = await db.select("clases", {}, { orden: "nombre" }); ctx.ninos = (await db.select("ninos", {}, { orden: "nombre" })).filter((n) => n.activo !== false); gestion(main); };

  const R = { direccion: "Dirección", profesora: "Profesora", familia: "Familia" };
  let cuerpo = "";
  if (tab === "ninos") {
    cuerpo = `<button class="btn bloque" data-nuevo-nino style="margin-bottom:1rem">${icono("mas_")} Añadir niño</button>
      <div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${ninosTodos.map((n) => {
        const fams = familias.filter((f) => f.nino_id === n.id).map((f) => usuarios.find((u) => u.id === f.usuario_id)?.nombre).filter(Boolean);
        return `<li><button class="fila" data-nino="${n.id}">${avatar(n.nombre, 42)}<span class="cuerpo"><b>${esc(n.nombre)} ${esc(n.apellidos || "")} ${n.activo === false ? '<span class="chip">De baja</span>' : ""}</b>
          <span class="suave">${esc(ctx.clases.find((c) => c.id === n.clase_id)?.nombre || "Sin clase")} · ${esc(edad(n.fecha_nacimiento))} · ${fams.length ? esc(fams.join(", ")) : "⚠️ sin familia"}</span></span></button></li>`;
      }).join("") || `<li>${vacio("👶", "Aún no hay niños.")}</li>`}</ul></div>`;
  } else if (tab === "usuarios") {
    cuerpo = `<button class="btn bloque" data-invitar style="margin-bottom:1rem">${icono("mas_")} Dar de alta a una familia o profesora</button>
      <div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${usuarios.map((u) => {
        const hijos = familias.filter((f) => f.usuario_id === u.id).map((f) => ninosTodos.find((n) => n.id === f.nino_id)?.nombre).filter(Boolean);
        return `<li><button class="fila" data-usuario="${u.id}">${avatar(u.nombre, 42)}<span class="cuerpo"><b>${esc(u.nombre)} ${u.activo === false ? '<span class="chip">Desactivado</span>' : ""}</b>
          <span class="suave">${R[u.rol] || u.rol}${hijos.length ? " de " + esc(hijos.join(", ")) : ""} · ${esc(u.email)}</span></span></button></li>`;
      }).join("")}</ul></div>`;
  } else {
    cuerpo = `<button class="btn bloque" data-nueva-clase style="margin-bottom:1rem">${icono("mas_")} Añadir clase</button>
      <div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${ctx.clases.map((c) => `<li><button class="fila" data-clase="${c.id}"><span class="ico">🧸</span><span class="cuerpo"><b>${esc(c.nombre)}</b>
        <span class="suave">${esc(c.descripcion || "")} · ${ninosTodos.filter((n) => n.clase_id === c.id && n.activo !== false).length} niños · ${esc(usuarios.find((u) => u.id === c.profesora_id)?.nombre || "sin profesora")}</span></span></button></li>`).join("") || `<li>${vacio("🧸", "Crea tu primera clase.")}</li>`}</ul></div>`;
  }

  main.innerHTML = `<button class="btn borde peq" data-volver>${icono("atras")} Más</button><h1 style="margin-top:.8rem">Gestión</h1>
    <div class="pestanas"><button data-t="ninos" class="${tab === "ninos" ? "sel" : ""}">Niños</button><button data-t="usuarios" class="${tab === "usuarios" ? "sel" : ""}">Familias y equipo</button><button data-t="clases" class="${tab === "clases" ? "sel" : ""}">Clases</button></div>
    ${cuerpo}`;
  main.querySelector("[data-volver]").onclick = () => ir("mas");
  main.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; gestion(main); }));

  // ---- Niños ----
  const formNino = (n = {}) => {
    const m = modal(n.id ? "Editar niño" : "Añadir niño", `<form>
      <div class="dos-col"><div><label>Nombre</label><input name="nombre" type="text" required maxlength="60" value="${esc(n.nombre || "")}"></div><div><label>Apellidos</label><input name="apellidos" type="text" maxlength="80" value="${esc(n.apellidos || "")}"></div></div>
      <div class="dos-col"><div><label>Nacimiento</label><input name="fecha_nacimiento" type="date" value="${esc(n.fecha_nacimiento || "")}"></div>
      <div><label>Clase</label><select name="clase_id">${ctx.clases.map((c) => `<option value="${c.id}" ${n.clase_id === c.id ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></div></div>
      <label>Alergias o intolerancias</label><input name="alergias" type="text" maxlength="200" value="${esc(n.alergias || "")}" placeholder="Déjalo vacío si no tiene">
      <label>Notas internas (las ve la familia)</label><textarea name="notas" maxlength="1000" style="min-height:70px">${esc(n.notas || "")}</textarea>
      ${n.id ? `<label class="check"><input type="checkbox" name="activo" ${n.activo === false ? "" : "checked"}> Matriculado (desmarca para darle de baja)</label>` : ""}
      <p class="error" data-err></p><button class="btn bloque" type="submit">Guardar</button></form>`);
    const f = m.el.querySelector("form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(f);
      if (!ctx.clases.length) return (f.querySelector("[data-err]").textContent = "Primero crea una clase.");
      const fila = { nombre: d.nombre, apellidos: d.apellidos, fecha_nacimiento: d.fecha_nacimiento || null, clase_id: d.clase_id, alergias: d.alergias, notas: d.notas };
      if (n.id) fila.activo = d.activo;
      try { n.id ? await db.update("ninos", n.id, fila) : await db.insert("ninos", { ...fila, activo: true }); m.cerrar(); toast("Guardado"); recargar(); }
      catch (err) { f.querySelector("[data-err]").textContent = err.message; }
    };
  };
  const nn = main.querySelector("[data-nuevo-nino]");
  if (nn) nn.onclick = () => formNino();
  main.querySelectorAll("[data-nino]").forEach((b) => (b.onclick = () => formNino(ninosTodos.find((n) => n.id === b.dataset.nino))));

  // ---- Usuarios ----
  const opNinos = ninosTodos.filter((n) => n.activo !== false).map((n) => `<option value="${n.id}">${esc(n.nombre)} ${esc(n.apellidos || "")}</option>`).join("");
  const inv = main.querySelector("[data-invitar]");
  if (inv) inv.onclick = () => {
    const m = modal("Dar de alta", `<form>
      <label>Rol</label><select name="rol"><option value="familia">Familia</option><option value="profesora">Profesora</option><option value="direccion">Dirección</option></select>
      <label>Nombre y apellidos</label><input name="nombre" type="text" required maxlength="100">
      <label>Email</label><input name="email" type="email" required maxlength="150" inputmode="email">
      <label>Teléfono (opcional)</label><input name="telefono" type="tel" maxlength="20">
      <div data-solo-familia><div class="dos-col"><div><label>Su hijo/a</label><select name="nino_id">${opNinos}</select></div><div><label>Parentesco</label><input name="parentesco" type="text" maxlength="40" placeholder="Madre, padre, tutor…"></div></div></div>
      <p class="ayuda">${db.demo ? "En la demo la cuenta se crea al momento con la contraseña demo1234." : "Le llegará un email de invitación para crear su contraseña y entrar."}</p>
      <p class="error" data-err></p><button class="btn bloque" type="submit">Dar de alta y enviar invitación</button></form>`);
    const f = m.el.querySelector("form");
    const toggle = () => (f.querySelector("[data-solo-familia]").style.display = f.rol.value === "familia" ? "" : "none");
    f.rol.onchange = toggle; toggle();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(f);
      if (d.rol === "familia" && !d.nino_id) return (f.querySelector("[data-err]").textContent = "Primero da de alta al niño.");
      try { await db.invitar(d); m.cerrar(); toast(db.demo ? "Cuenta creada" : "Invitación enviada a " + d.email); recargar(); }
      catch (err) { f.querySelector("[data-err]").textContent = err.message; }
    };
  };
  main.querySelectorAll("[data-usuario]").forEach((b) => (b.onclick = () => {
    const u = usuarios.find((x) => x.id === b.dataset.usuario);
    const misF = familias.filter((f) => f.usuario_id === u.id);
    const m = modal(u.nombre, `<p class="suave">${esc(u.email)} · ${R[u.rol]}</p>
      ${u.rol === "familia" ? `<h3>Niños vinculados</h3><ul class="lista">${misF.map((f) => `<li class="fila" style="cursor:default"><span class="cuerpo"><b>${esc(ninosTodos.find((n) => n.id === f.nino_id)?.nombre || "")}</b><span class="suave">${esc(f.parentesco || "")}</span></span><button class="btn borde peq" data-desv="${f.id}">Quitar</button></li>`).join("") || '<li class="suave">Ninguno</li>'}</ul>
        <form data-vinc class="dos-col" style="align-items:end"><div><label>Vincular otro hijo/a</label><select name="nino_id">${opNinos}</select></div><button class="btn sec">Vincular</button></form>` : ""}
      ${u.id !== db.usuario.id ? `<button class="btn borde bloque" data-activo style="margin-top:1rem;${u.activo === false ? "" : "color:var(--peligro)"}">${u.activo === false ? "Reactivar cuenta" : "Desactivar cuenta (ya no podrá entrar)"}</button>` : ""}`);
    const fv = m.el.querySelector("[data-vinc]");
    if (fv) fv.onsubmit = async (e) => { e.preventDefault(); try { await db.insert("familias", { usuario_id: u.id, nino_id: fv.nino_id.value, parentesco: misF[0]?.parentesco || "" }); m.cerrar(); recargar(); } catch (err) { toast(err.message); } };
    m.el.querySelectorAll("[data-desv]").forEach((x) => (x.onclick = async () => { if (await confirmar("Esta familia dejará de ver a este niño.", { si: "Quitar", peligro: true })) { await db.remove("familias", x.dataset.desv).catch((er) => toast(er.message)); m.cerrar(); recargar(); } }));
    const ac = m.el.querySelector("[data-activo]");
    if (ac) ac.onclick = async () => { try { await db.update("usuarios", u.id, { activo: u.activo === false }); m.cerrar(); toast("Hecho"); recargar(); } catch (err) { toast(err.message); } };
  }));

  // ---- Clases ----
  const profes = usuarios.filter((u) => u.rol !== "familia");
  const formClase = (c = {}) => {
    const m = modal(c.id ? "Editar clase" : "Nueva clase", `<form>
      <label>Nombre</label><input name="nombre" type="text" required maxlength="60" value="${esc(c.nombre || "")}" placeholder="Ej.: Los Ositos">
      <label>Descripción</label><input name="descripcion" type="text" maxlength="100" value="${esc(c.descripcion || "")}" placeholder="Ej.: 1 a 2 años">
      <label>Profesora</label><select name="profesora_id"><option value="">Sin asignar</option>${profes.map((u) => `<option value="${u.id}" ${c.profesora_id === u.id ? "selected" : ""}>${esc(u.nombre)}</option>`).join("")}</select>
      <p class="error" data-err></p><button class="btn bloque" type="submit">Guardar</button></form>`);
    const f = m.el.querySelector("form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(f);
      const fila = { nombre: d.nombre, descripcion: d.descripcion, profesora_id: d.profesora_id || null };
      try { c.id ? await db.update("clases", c.id, fila) : await db.insert("clases", fila); m.cerrar(); recargar(); } catch (err) { f.querySelector("[data-err]").textContent = err.message; }
    };
  };
  const nc = main.querySelector("[data-nueva-clase]");
  if (nc) nc.onclick = () => formClase();
  main.querySelectorAll("[data-clase]").forEach((b) => (b.onclick = () => formClase(ctx.clases.find((c) => c.id === b.dataset.clase))));
}

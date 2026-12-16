/* CALENDARIO: festivos, cierres, horarios especiales y eventos. */
import { db } from "../data.js";
import { ctx } from "../app.js";
import { esc, icono, hoyISO, sumaDias, mesAnio, fechaLarga, TIPOS_EVENTO, modal, confirmar, toast, datosForm, vacio } from "../ui.js";
import { eventosDelDia, estadoDia, chipEvento, textoHorario, rangoFechas } from "../comun.js";

export default async function calendario(main) {
  const eventos = await db.select("eventos_calendario", {}, { orden: "fecha" });
  const hoy = hoyISO();
  let mes = hoy.slice(0, 7) + "-01";
  let sel = hoy;

  const pintar = () => {
    main.innerHTML = `<h1>Calendario</h1>
      <div class="tarjeta">${rejilla(eventos, mes, sel, hoy)}
        <div class="leyenda"><span class="chip rojo">🔒 Cerrado</span><span class="chip ambar">⏰ Horario especial</span><span class="chip morado">👩‍🍼 Servicios mínimos</span><span class="chip azul">📌 Evento</span></div>
      </div>
      <div class="seccion-titulo cap" style="text-transform:none;font-size:.95rem;letter-spacing:0">${esc(fechaLarga(sel))}</div>
      ${diaSel(eventos, sel)}
      <div class="seccion-titulo">Próximas fechas</div>
      ${proximas(eventos, hoy)}
      <p class="ayuda" style="text-align:center">🔔 Te avisamos el día antes a las 20:00 de cada cierre, horario especial o evento.</p>
      ${db.esStaff() ? `<button class="fab" data-nuevo aria-label="Nueva fecha">${icono("mas_")}</button>` : ""}`;
    main.querySelector("[data-prev]").onclick = () => { mes = mesRel(mes, -1); pintar(); };
    main.querySelector("[data-next]").onclick = () => { mes = mesRel(mes, 1); pintar(); };
    main.querySelectorAll("[data-dia]").forEach((b) => (b.onclick = () => { sel = b.dataset.dia; if (sel.slice(0, 7) !== mes.slice(0, 7)) mes = sel.slice(0, 7) + "-01"; pintar(); }));
    main.querySelectorAll("[data-editar]").forEach((b) => (b.onclick = () => form(eventos.find((e) => e.id === b.dataset.editar))));
    const n = main.querySelector("[data-nuevo]");
    if (n) n.onclick = () => form({ fecha: sel });
  };

  async function form(ev = {}) {
    const m = modal(ev.id ? "Editar fecha" : "Nueva fecha", `<form>
      <label>Tipo</label>
      <select name="tipo">${Object.entries(TIPOS_EVENTO).map(([k, t]) => `<option value="${k}" ${ev.tipo === k ? "selected" : ""}>${t.e} ${t.t}</option>`).join("")}</select>
      <label>Título</label><input name="titulo" type="text" required maxlength="120" value="${esc(ev.titulo || "")}" placeholder="Ej.: Navidad: cerrado">
      <div class="dos-col"><div><label>Fecha</label><input name="fecha" type="date" required value="${esc(ev.fecha || hoy)}"></div>
      <div><label>Hasta (opcional)</label><input name="fecha_fin" type="date" value="${esc(ev.fecha_fin || "")}"></div></div>
      <div class="dos-col"><div><label>Hora inicio</label><input name="hora_inicio" type="time" value="${esc((ev.hora_inicio || "").slice(0, 5))}"></div>
      <div><label>Hora fin</label><input name="hora_fin" type="time" value="${esc((ev.hora_fin || "").slice(0, 5))}"></div></div>
      <label>Descripción (opcional)</label><textarea name="descripcion" maxlength="1000">${esc(ev.descripcion || "")}</textarea>
      <label>¿Para quién?</label><select name="clase_id"><option value="">Toda la guardería</option>${ctx.clases.map((c) => `<option value="${c.id}" ${ev.clase_id === c.id ? "selected" : ""}>Clase: ${esc(c.nombre)}</option>`).join("")}</select>
      <label class="check"><input type="checkbox" name="recordatorio" ${ev.recordatorio === false ? "" : "checked"}> Enviar recordatorio el día antes a las 20:00</label>
      <p class="error" data-err></p>
      <div class="fila-btns">${ev.id ? `<button type="button" class="btn borde" data-borrar style="color:var(--peligro)">Borrar</button>` : ""}<button class="btn" type="submit">Guardar</button></div></form>`);
    const f = m.el.querySelector("form");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = datosForm(f);
      if (d.fecha_fin && d.fecha_fin < d.fecha) return (f.querySelector("[data-err]").textContent = "La fecha final no puede ser anterior.");
      const fila = { tipo: d.tipo, titulo: d.titulo, fecha: d.fecha, fecha_fin: d.fecha_fin || null, hora_inicio: d.hora_inicio || null, hora_fin: d.hora_fin || null, descripcion: d.descripcion, clase_id: d.clase_id || null, recordatorio: d.recordatorio };
      try {
        if (ev.id) Object.assign(ev, await db.update("eventos_calendario", ev.id, fila));
        else eventos.push((await db.insert("eventos_calendario", fila))[0]);
        eventos.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
        m.cerrar(); toast("Guardado"); sel = d.fecha; mes = d.fecha.slice(0, 7) + "-01"; pintar();
      } catch (err) { f.querySelector("[data-err]").textContent = err.message; }
    };
    const b = f.querySelector("[data-borrar]");
    if (b) b.onclick = async () => {
      if (!(await confirmar("¿Borrar esta fecha del calendario?", { si: "Borrar", peligro: true }))) return;
      try { await db.remove("eventos_calendario", ev.id); eventos.splice(eventos.indexOf(ev), 1); m.cerrar(); pintar(); } catch (err) { toast(err.message); }
    };
  }
  pintar();
}

function mesRel(mes, n) {
  const [y, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

function rejilla(eventos, mes, sel, hoy) {
  const [y, m] = mes.split("-").map(Number);
  const primero = new Date(Date.UTC(y, m - 1, 1));
  const offset = (primero.getUTCDay() + 6) % 7; // semana empieza en lunes
  let inicio = sumaDias(mes, -offset);
  let celdas = "";
  for (let i = 0; i < 42; i++) {
    const d = sumaDias(inicio, i);
    if (i === 35 && d.slice(0, 7) !== mes.slice(0, 7)) break;
    const est = estadoDia(eventos, d);
    const evs = eventosDelDia(eventos, d);
    const cls = ["cal-dia", d.slice(0, 7) !== mes.slice(0, 7) ? "otro-mes" : "", d === hoy ? "hoy" : "", d === sel ? "sel" : "",
      est.clase === "cerrado" ? "cerrado" : est.clase === "especial" ? "especial" : "", est.clase === "finde" ? "finde" : ""].join(" ");
    const puntos = [...new Set(evs.map((e) => e.tipo))].slice(0, 3).map((t) => `<i style="background:${(TIPOS_EVENTO[t] || TIPOS_EVENTO.evento).color}"></i>`).join("");
    celdas += `<button class="${cls}" data-dia="${d}" aria-label="${esc(fechaLarga(d))}${evs.length ? ": " + esc(evs.map((e) => e.titulo).join(", ")) : ""}">${Number(d.slice(8))}<span class="cal-puntos">${puntos}</span></button>`;
  }
  return `<div class="cal-cab"><button class="btn-icono" data-prev aria-label="Mes anterior">${icono("atras")}</button><h2>${esc(mesAnio(mes))}</h2><button class="btn-icono" data-next aria-label="Mes siguiente">${icono("sig")}</button></div>
    <div class="cal-grid">${["L", "M", "X", "J", "V", "S", "D"].map((d) => `<div class="dsem">${d}</div>`).join("")}${celdas}</div>`;
}

function tarjetaEvento(e) {
  const clase = e.clase_id ? ctx.clases.find((c) => c.id === e.clase_id)?.nombre : "";
  return `<div class="tarjeta" style="border-left:5px solid ${(TIPOS_EVENTO[e.tipo] || TIPOS_EVENTO.evento).color}">
    <div class="tarjeta-cab"><div>${chipEvento(e.tipo)} ${clase ? `<span class="chip">${esc(clase)}</span>` : ""}</div>
    ${db.esStaff() ? `<button class="btn-icono" data-editar="${e.id}" aria-label="Editar">${icono("lapiz")}</button>` : ""}</div>
    <b>${esc(e.titulo)}</b>
    <div class="suave peq">${esc(rangoFechas(e))}${textoHorario(e) ? " · " + esc(textoHorario(e)) : ""}</div>
    ${e.descripcion ? `<p class="peq" style="margin:.4rem 0 0">${esc(e.descripcion)}</p>` : ""}</div>`;
}

function diaSel(eventos, d) {
  const est = estadoDia(eventos, d);
  const evs = eventosDelDia(eventos, d);
  if (!evs.length) return `<div class="tarjeta"><b>${est.e} ${esc(est.t)}</b><div class="suave peq">${esc(est.detalle)}</div></div>`;
  return evs.map(tarjetaEvento).join("");
}

function proximas(eventos, hoy) {
  const fut = eventos.filter((e) => (e.fecha_fin || e.fecha) >= hoy).slice(0, 8);
  if (!fut.length) return vacio("📅", "No hay fechas próximas.");
  return `<div class="tarjeta" style="padding:.3rem 1rem"><ul class="lista">${fut.map((e) => `<li class="fila" style="cursor:default">
    <span class="ico" style="background:${(TIPOS_EVENTO[e.tipo] || TIPOS_EVENTO.evento).color}22">${(TIPOS_EVENTO[e.tipo] || TIPOS_EVENTO.evento).e}</span>
    <span class="cuerpo"><b>${esc(e.titulo)}</b><span class="suave">${esc(rangoFechas(e))}${textoHorario(e) ? " · " + esc(textoHorario(e)) : ""}</span></span></li>`).join("")}</ul></div>`;
}

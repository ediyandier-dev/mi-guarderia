// Función "push": envía las notificaciones al móvil de las familias.
// La llama la base de datos (avisos nuevos, mensajes, salud, autorizaciones)
// y la tarea programada de las 20:00 (recordatorios del calendario).
//
// Secretos necesarios (supabase secrets set ...):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:tu@email), PUSH_SECRET
//   APP_URL (opcional: dirección pública de la app), APP_NOMBRE (opcional)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
const NOMBRE = Deno.env.get("APP_NOMBRE") || "Guardería";
const APP_URL = (Deno.env.get("APP_URL") || "").replace(/\/$/, "");

type Aviso = { title: string; body: string; url: string; tag: string };

// Familias (usuarios) de unos niños concretos
async function familiasDeNinos(ninos: string[]): Promise<string[]> {
  if (!ninos.length) return [];
  const { data } = await sb.from("familias").select("usuario_id").in("nino_id", ninos);
  return [...new Set((data || []).map((f) => f.usuario_id))];
}
// Familias de una clase (o de toda la guardería si clase es null)
async function familiasDeClase(clase: string | null): Promise<string[]> {
  let q = sb.from("ninos").select("id").eq("activo", true);
  if (clase) q = q.eq("clase_id", clase);
  const { data } = await q;
  return familiasDeNinos((data || []).map((n) => n.id));
}

async function enviar(usuarios: string[], aviso: Aviso) {
  if (!usuarios.length) return 0;
  const { data: activos } = await sb.from("usuarios").select("id").in("id", usuarios).eq("activo", true);
  const ids = (activos || []).map((u) => u.id);
  if (!ids.length) return 0;
  const { data: subs } = await sb.from("suscripciones_push").select("*").in("usuario_id", ids);
  const payload = JSON.stringify({ ...aviso, url: APP_URL ? APP_URL + "/" + aviso.url : aviso.url });
  let ok = 0;
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: "high" });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from("suscripciones_push").delete().eq("id", s.id); // móvil dado de baja
      else console.error("push", code, (e as Error).message);
    }
  }));
  return ok;
}

// Las notificaciones NUNCA llevan datos del niño: solo invitan a abrir la app.
async function nuevo(tabla: string, id: string) {
  const { data: r } = await sb.from(tabla).select("*").eq("id", id).maybeSingle();
  if (!r) return 0;
  switch (tabla) {
    case "avisos":
      return enviar(await familiasDeClase(r.clase_id), { title: r.urgente ? `🚨 ${NOMBRE}: aviso urgente` : NOMBRE, body: r.titulo, url: `#/avisos/${r.id}`, tag: "aviso-" + r.id });
    case "mensajes":
      return enviar(await familiasDeNinos([r.nino_id]), { title: NOMBRE, body: "Tienes un mensaje nuevo de la profesora", url: "#/mas/mensajes", tag: "mensaje" });
    case "salud_avisos":
      return enviar(await familiasDeNinos([r.nino_id]), { title: `🩺 ${NOMBRE}`, body: "Aviso de salud. Ábrelo para ver los detalles.", url: "#/mas/salud", tag: "salud-" + r.id });
    case "autorizaciones":
      if (r.origen !== "guarderia") return 0;
      return enviar(await familiasDeNinos([r.nino_id]), { title: NOMBRE, body: "Tienes una autorización pendiente de firma", url: "#/mas/autorizaciones", tag: "aut" });
  }
  return 0;
}

const ahoraMadrid = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) };
};
const sumaDia = (iso: string) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

async function recordatorios(forzar = false) {
  const { fecha, hora } = ahoraMadrid();
  if (hora !== 20 && !forzar) return { omitido: `Son las ${hora}:00 en Madrid` };
  const manana = sumaDia(fecha);
  // Eventos que empiezan mañana (los de varios días solo se recuerdan el día antes de empezar)
  const { data: eventos } = await sb.from("eventos_calendario").select("*").eq("recordatorio", true).eq("fecha", manana);
  let enviados = 0;
  for (const e of eventos || []) {
    const { error } = await sb.from("recordatorios_enviados").insert({ evento_id: e.id, fecha: manana });
    if (error) continue; // ya se envió
    const horario = e.hora_inicio && e.hora_fin ? ` (de ${hhmm(e.hora_inicio)} a ${hhmm(e.hora_fin)})` : "";
    const textos: Record<string, string> = {
      cierre: `Mañana la guardería está cerrada: ${e.titulo}`,
      festivo: `Mañana es festivo: ${e.titulo}`,
      horario_especial: `Mañana hay horario especial${horario}: ${e.titulo}`,
      servicios_minimos: `Desde mañana: ${e.titulo}`,
      evento: `Mañana: ${e.titulo}${horario}`,
    };
    enviados += await enviar(await familiasDeClase(e.clase_id), { title: `🔔 ${NOMBRE}`, body: textos[e.tipo] || `Mañana: ${e.titulo}`, url: "#/calendario", tag: "cal-" + e.id });
  }
  return { manana, eventos: (eventos || []).length, enviados };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const secreto = Deno.env.get("PUSH_SECRET");
  if (!secreto || req.headers.get("x-push-secret") !== secreto) return new Response("No autorizado", { status: 401 });
  try {
    const body = await req.json();
    let res: unknown;
    if (body.tipo === "nuevo") res = { enviados: await nuevo(String(body.tabla), String(body.id)) };
    else if (body.tipo === "recordatorios") res = await recordatorios(body.forzar === true);
    else return new Response("Tipo desconocido", { status: 400 });
    return Response.json(res);
  } catch (e) {
    console.error(e);
    return new Response("Error: " + (e as Error).message, { status: 500 });
  }
});

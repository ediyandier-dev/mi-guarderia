// Función "invitar": dirección da de alta a una familia o profesora.
// Envía un email de invitación para que cree su contraseña y vincula a la familia con su hijo.
// Solo funciona si quien la llama es un usuario con rol "direccion".
//
// Secretos: APP_URL (dirección pública de la app, a la que vuelve el email de invitación)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // 1. ¿Quién llama? Debe ser dirección
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: quien } = await admin.auth.getUser(token);
  if (!quien?.user) return json({ error: "Sesión no válida" }, 401);
  const { data: perfil } = await admin.from("usuarios").select("rol, activo").eq("id", quien.user.id).maybeSingle();
  if (!perfil || perfil.rol !== "direccion" || !perfil.activo) return json({ error: "Solo dirección puede dar de alta usuarios" }, 403);

  // 2. Datos
  let d: Record<string, string>;
  try { d = await req.json(); } catch { return json({ error: "Datos no válidos" }, 400); }
  const email = String(d.email || "").trim().toLowerCase();
  const nombre = String(d.nombre || "").trim().slice(0, 100);
  const rol = ["familia", "profesora", "direccion"].includes(d.rol) ? d.rol : "familia";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Email no válido" }, 400);
  if (!nombre) return json({ error: "Falta el nombre" }, 400);
  if (rol === "familia" && !d.nino_id) return json({ error: "Elige el niño de esta familia" }, 400);

  // 3. ¿Ya existe? Entonces solo se vincula. Si no, se invita por email.
  let userId: string | null = null;
  const { data: existente } = await admin.from("usuarios").select("id").eq("email", email).maybeSingle();
  if (existente) userId = existente.id;
  else {
    const redirectTo = Deno.env.get("APP_URL") || undefined;
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { nombre }, redirectTo });
    if (error) return json({ error: "No se pudo enviar la invitación: " + error.message }, 400);
    userId = data.user.id;
  }

  // 4. Ficha del usuario con su rol
  const { error: e1 } = await admin.from("usuarios").upsert({ id: userId, email, nombre, rol, telefono: String(d.telefono || "").slice(0, 20), activo: true }, { onConflict: "id" });
  if (e1) return json({ error: e1.message }, 400);

  // 5. Vincular con el niño
  if (rol === "familia") {
    const { error: e2 } = await admin.from("familias").upsert({ usuario_id: userId, nino_id: d.nino_id, parentesco: String(d.parentesco || "").slice(0, 40) }, { onConflict: "usuario_id,nino_id" });
    if (e2) return json({ error: e2.message }, 400);
  }
  return json({ ok: true, id: userId, invitado: !existente });
});

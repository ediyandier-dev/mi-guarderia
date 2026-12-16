/* Capa de datos.
 * - MODO DEMO: todo vive en este navegador (localStorage) con datos de ejemplo.
 *   Aplica las mismas reglas de privacidad que el servidor, para que la prueba sea realista.
 * - MODO REAL: Supabase (Postgres + Auth + Storage). La privacidad la garantiza
 *   la base de datos con Row Level Security (ver supabase/schema.sql).
 */
import { CFG } from "./ui.js";
import { crearDatosDemo } from "./demo-seed.js";

const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2));
const ahora = () => new Date().toISOString();

// Tablas cuyos datos pertenecen a un niño concreto
const TABLAS_NINO = ["diario", "meriendas", "mensajes", "autorizaciones", "pagos", "salud_avisos", "vacunas"];
// Escritura reservada a dirección
const SOLO_DIRECCION = ["usuarios", "clases", "ninos", "familias", "pagos"];

function cumpleFiltro(fila, filtro) {
  for (const [k, v] of Object.entries(filtro || {})) {
    const x = fila[k];
    if (Array.isArray(v)) { if (!v.includes(x)) return false; }
    else if (v && typeof v === "object") {
      if ("gte" in v && !(x >= v.gte)) return false;
      if ("lte" in v && !(x <= v.lte)) return false;
      if ("gt" in v && !(x > v.gt)) return false;
      if ("lt" in v && !(x < v.lt)) return false;
      if ("neq" in v && x === v.neq) return false;
      if ("is" in v && (x ?? null) !== v.is) return false;
    } else if (x !== v) return false;
  }
  return true;
}
function ordenar(filas, { orden, desc } = {}) {
  if (!orden) return filas;
  return filas.sort((a, b) => {
    const x = a[orden] ?? "", y = b[orden] ?? "";
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1);
  });
}

// =====================================================================
//  MODO DEMO
// =====================================================================
const CLAVE = "mg-demo-v1";
const demo = {
  datos: null,
  usuario: null,
  oyentes: new Set(),

  cargar() {
    try { this.datos = JSON.parse(localStorage.getItem(CLAVE)); } catch (_) { this.datos = null; }
    if (!this.datos || !this.datos.tablas) { this.datos = crearDatosDemo(); this.guardar(false); }
  },
  guardar(avisar = true) {
    try { localStorage.setItem(CLAVE, JSON.stringify(this.datos)); }
    catch (e) { throw new Error("El navegador se ha quedado sin espacio para la demo. Pulsa «Reiniciar demo»."); }
    if (avisar) this.oyentes.forEach((f) => f());
  },
  t(n) { return (this.datos.tablas[n] ||= []); },

  misNinos(u = this.usuario) {
    return new Set(this.t("familias").filter((f) => f.usuario_id === u.id).map((f) => f.nino_id));
  },
  misClases(u = this.usuario) {
    const n = this.misNinos(u);
    return new Set(this.t("ninos").filter((x) => n.has(x.id)).map((x) => x.clase_id));
  },
  esStaff(u = this.usuario) { return u && (u.rol === "direccion" || u.rol === "profesora"); },

  // Réplica de las políticas RLS del servidor
  puedeVer(tabla, f, u = this.usuario) {
    if (!u) return false;
    if (this.esStaff(u)) return true;
    const ninos = this.misNinos(u), clases = this.misClases(u);
    switch (tabla) {
      case "usuarios": return f.id === u.id || f.rol !== "familia";
      case "ninos": return ninos.has(f.id);
      case "clases": return clases.has(f.id);
      case "familias": return f.usuario_id === u.id;
      case "avisos": return (!f.clase_id || clases.has(f.clase_id)) && f.publicado_en <= ahora();
      case "lecturas_avisos": return f.usuario_id === u.id;
      case "eventos_calendario": return !f.clase_id || clases.has(f.clase_id);
      case "actividades": return clases.has(f.clase_id);
      case "foto_ninos": return ninos.has(f.nino_id);
      case "actividad_fotos": return this.t("foto_ninos").some((x) => x.foto_id === f.id && ninos.has(x.nino_id));
      case "documentos": return (!f.clase_id && !f.nino_id) || clases.has(f.clase_id) || ninos.has(f.nino_id);
      case "suscripciones_push": return f.usuario_id === u.id;
      default: return TABLAS_NINO.includes(tabla) ? ninos.has(f.nino_id) : false;
    }
  },
  puedeEscribir(tabla) {
    const u = this.usuario;
    if (!u) return false;
    if (tabla === "suscripciones_push") return true;
    if (!this.esStaff(u)) return false;
    if (SOLO_DIRECCION.includes(tabla)) return u.rol === "direccion";
    return true;
  },
  comprobar(tabla) {
    if (!this.puedeEscribir(tabla)) throw new Error("No tienes permiso para hacer esto.");
  },
  // Regla del servidor: no se puede etiquetar en una foto a un niño sin permiso de imagen
  validarFotoNino(fila) {
    const ok = this.t("autorizaciones").some((a) => a.nino_id === fila.nino_id && a.tipo === "imagen" && a.estado === "aceptada");
    if (!ok) throw new Error("Este niño no tiene autorización de uso de fotos.");
  },

  async select(tabla, filtro, opts = {}) {
    let filas = this.t(tabla).filter((f) => this.puedeVer(tabla, f) && cumpleFiltro(f, filtro));
    filas = ordenar(filas.map((f) => ({ ...f })), opts);
    return opts.limite ? filas.slice(0, opts.limite) : filas;
  },
  async insert(tabla, filas) {
    this.comprobar(tabla);
    const arr = (Array.isArray(filas) ? filas : [filas]).map((f) => ({ id: uuid(), creado_en: ahora(), ...f }));
    if (tabla === "foto_ninos") arr.forEach((f) => this.validarFotoNino(f));
    if (tabla === "avisos") arr.forEach((f) => { f.publicado_en ||= ahora(); f.autor_id ||= this.usuario.id; });
    if (["actividades", "mensajes", "autorizaciones"].includes(tabla)) arr.forEach((f) => (f.autor_id ||= this.usuario.id));
    this.t(tabla).push(...arr);
    this.guardar();
    if (tabla === "avisos" || tabla === "mensajes") notificarDemo(tabla, arr[0]);
    return arr;
  },
  async update(tabla, id, cambios) {
    this.comprobar(tabla);
    const f = this.t(tabla).find((x) => x.id === id);
    if (!f) throw new Error("No encontrado");
    Object.assign(f, cambios, { actualizado_en: ahora() });
    this.guardar();
    return { ...f };
  },
  async upsert(tabla, fila, conflicto) {
    this.comprobar(tabla);
    const claves = conflicto.split(",");
    const f = this.t(tabla).find((x) => claves.every((k) => x[k] === fila[k]));
    if (f) { Object.assign(f, fila, { actualizado_en: ahora() }); this.guardar(); return { ...f }; }
    return (await this.insert(tabla, fila))[0];
  },
  async remove(tabla, id) {
    this.comprobar(tabla);
    const arr = this.t(tabla);
    const i = arr.findIndex((x) => x.id === id);
    if (i >= 0) arr.splice(i, 1);
    if (tabla === "actividades") {
      const fotos = this.t("actividad_fotos").filter((x) => x.actividad_id === id).map((x) => x.id);
      this.datos.tablas.actividad_fotos = this.t("actividad_fotos").filter((x) => x.actividad_id !== id);
      this.datos.tablas.foto_ninos = this.t("foto_ninos").filter((x) => !fotos.includes(x.foto_id));
    }
    if (tabla === "avisos") this.datos.tablas.lecturas_avisos = this.t("lecturas_avisos").filter((x) => x.aviso_id !== id);
    this.guardar();
  },

  // Funciones del servidor (en Supabase son funciones SQL seguras)
  async rpc(nombre, a) {
    const u = this.usuario;
    if (!u) throw new Error("Sesión caducada");
    if (nombre === "marcar_leido") {
      const aviso = this.t("avisos").find((x) => x.id === a.p_aviso);
      if (!aviso || !this.puedeVer("avisos", aviso)) throw new Error("Aviso no disponible");
      if (!this.t("lecturas_avisos").some((x) => x.aviso_id === a.p_aviso && x.usuario_id === u.id)) {
        this.t("lecturas_avisos").push({ id: uuid(), aviso_id: a.p_aviso, usuario_id: u.id, leido_en: ahora() });
        this.guardar();
      }
      return true;
    }
    if (nombre === "firmar_autorizacion") {
      const aut = this.t("autorizaciones").find((x) => x.id === a.p_id);
      if (!aut || !this.misNinos().has(aut.nino_id)) throw new Error("Autorización no disponible");
      if (aut.estado !== "pendiente") throw new Error("Esta autorización ya está respondida");
      if (!a.p_firma || !a.p_nombre) throw new Error("Falta la firma o el nombre");
      Object.assign(aut, { estado: a.p_aceptar ? "aceptada" : "rechazada", firma: a.p_firma, firmante_nombre: a.p_nombre, respondida_por: u.id, respondida_en: ahora() });
      this.guardar();
      return true;
    }
    if (nombre === "solicitar_autorizacion") {
      if (!this.misNinos().has(a.p_nino)) throw new Error("No puedes hacer esto para este niño");
      if (!["recogida", "medicacion"].includes(a.p_tipo)) throw new Error("Tipo no permitido");
      if (!a.p_firma || !a.p_nombre) throw new Error("Falta la firma o el nombre");
      const fila = { id: uuid(), creado_en: ahora(), nino_id: a.p_nino, tipo: a.p_tipo, titulo: a.p_titulo, descripcion: "", datos: a.p_datos, estado: "aceptada", origen: "familia", autor_id: u.id, firma: a.p_firma, firmante_nombre: a.p_nombre, respondida_por: u.id, respondida_en: ahora() };
      this.t("autorizaciones").push(fila);
      this.guardar();
      return fila.id;
    }
    throw new Error("Función desconocida: " + nombre);
  },

  async subir(bucket, blob) {
    this.comprobar(bucket === "fotos" ? "actividad_fotos" : "documentos");
    const dataURL = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
    const path = bucket + "/" + uuid();
    this.datos.archivos[path] = dataURL;
    this.guardar(false);
    return path;
  },
  async url(bucket, path) { return this.datos.archivos[path] || this.datos.archivos[bucket + "/" + path] || ""; },

  async entrar(email, pass) {
    const u = this.t("usuarios").find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!u || pass !== "demo1234") throw new Error("Email o contraseña incorrectos");
    this.usuario = u;
    sessionStorage.setItem("mg-demo-sesion", u.id);
    return u;
  },
  async salir() { this.usuario = null; sessionStorage.removeItem("mg-demo-sesion"); },
  reiniciar() { localStorage.removeItem(CLAVE); sessionStorage.removeItem("mg-demo-sesion"); },
};

// En la demo, cuando una pestaña publica un aviso, las demás muestran la notificación
function notificarDemo(tabla, fila) {
  try { localStorage.setItem("mg-demo-evento", JSON.stringify({ tabla, id: fila.id, t: Date.now() })); } catch (_) {}
}

// =====================================================================
//  MODO REAL (Supabase)
// =====================================================================
const real = {
  sb: null,
  usuario: null,
  urls: new Map(),

  async cargar() {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm");
    this.sb = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  },
  err(e) { if (e) throw new Error(traducirError(e.message || String(e))); },
  aplicarFiltro(q, filtro) {
    for (const [k, v] of Object.entries(filtro || {})) {
      if (Array.isArray(v)) q = q.in(k, v.length ? v : ["00000000-0000-0000-0000-000000000000"]);
      else if (v && typeof v === "object") {
        if ("gte" in v) q = q.gte(k, v.gte);
        if ("lte" in v) q = q.lte(k, v.lte);
        if ("gt" in v) q = q.gt(k, v.gt);
        if ("lt" in v) q = q.lt(k, v.lt);
        if ("neq" in v) q = q.neq(k, v.neq);
        if ("is" in v) q = q.is(k, v.is);
      } else q = q.eq(k, v);
    }
    return q;
  },
  async select(tabla, filtro, opts = {}) {
    let q = this.aplicarFiltro(this.sb.from(tabla).select("*"), filtro);
    if (opts.orden) q = q.order(opts.orden, { ascending: !opts.desc });
    if (opts.limite) q = q.limit(opts.limite);
    const { data, error } = await q;
    this.err(error);
    return data || [];
  },
  async insert(tabla, filas) {
    const { data, error } = await this.sb.from(tabla).insert(filas).select();
    this.err(error);
    return data;
  },
  async update(tabla, id, cambios) {
    const { data, error } = await this.sb.from(tabla).update(cambios).eq("id", id).select().maybeSingle();
    this.err(error);
    return data;
  },
  async upsert(tabla, fila, conflicto) {
    const { data, error } = await this.sb.from(tabla).upsert(fila, { onConflict: conflicto }).select().single();
    this.err(error);
    return data;
  },
  async remove(tabla, id) {
    const { error } = await this.sb.from(tabla).delete().eq("id", id);
    this.err(error);
  },
  async rpc(nombre, args) {
    const { data, error } = await this.sb.rpc(nombre, args);
    this.err(error);
    return data;
  },
  async subir(bucket, blob, nombre = "") {
    const ext = (nombre.split(".").pop() || (blob.type.includes("pdf") ? "pdf" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${new Date().toISOString().slice(0, 7)}/${uuid()}.${ext || "bin"}`;
    const { error } = await this.sb.storage.from(bucket).upload(path, blob, { contentType: blob.type || undefined, upsert: false });
    this.err(error);
    return path;
  },
  // Enlace temporal (1 hora): las fotos nunca son públicas
  async url(bucket, path) {
    if (!path) return "";
    const k = bucket + "/" + path, c = this.urls.get(k);
    if (c && c.hasta > Date.now()) return c.url;
    const { data, error } = await this.sb.storage.from(bucket).createSignedUrl(path, 3600);
    if (error) return "";
    this.urls.set(k, { url: data.signedUrl, hasta: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  },
  async cargarPerfil() {
    const { data: { session } } = await this.sb.auth.getSession();
    if (!session) { this.usuario = null; return null; }
    const { data, error } = await this.sb.from("usuarios").select("*").eq("id", session.user.id).maybeSingle();
    if (error || !data) { this.usuario = null; throw new Error("Tu cuenta aún no está dada de alta en la guardería. Habla con dirección."); }
    if (data.activo === false) { await this.sb.auth.signOut(); throw new Error("Tu cuenta está desactivada. Habla con dirección."); }
    this.usuario = data;
    return data;
  },
  async entrar(email, pass) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password: pass });
    this.err(error);
    return this.cargarPerfil();
  },
  async salir() { await this.sb.auth.signOut(); this.usuario = null; this.urls.clear(); },
  async recuperar(email) {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    this.err(error);
  },
  async cambiarPass(pass) {
    const { error } = await this.sb.auth.updateUser({ password: pass });
    this.err(error);
  },
  async invitar(datos) {
    const { data, error } = await this.sb.functions.invoke("invitar", { body: datos });
    if (error) {
      let msg = error.message;
      try { msg = (await error.context.json()).error || msg; } catch (_) {}
      throw new Error(msg);
    }
    return data;
  },
};

function traducirError(m) {
  if (/Invalid login credentials/i.test(m)) return "Email o contraseña incorrectos";
  if (/Email not confirmed/i.test(m)) return "Confirma tu email desde el correo que te hemos enviado";
  if (/row-level security|permission denied|violates row-level/i.test(m)) return "No tienes permiso para hacer esto.";
  if (/duplicate key/i.test(m)) return "Ya existe un registro igual.";
  if (/Password should be/i.test(m)) return "La contraseña debe tener al menos 8 caracteres.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sin conexión. Revisa tu internet e inténtalo de nuevo.";
  return m;
}

// =====================================================================
//  API común que usa toda la app
// =====================================================================
const B = DEMO ? demo : real;
export const db = {
  demo: DEMO,
  get usuario() { return B.usuario; },
  esStaff() { return !!B.usuario && (B.usuario.rol === "direccion" || B.usuario.rol === "profesora"); },
  esDireccion() { return !!B.usuario && B.usuario.rol === "direccion"; },

  async iniciar() {
    if (DEMO) {
      demo.cargar();
      const id = sessionStorage.getItem("mg-demo-sesion");
      demo.usuario = id ? demo.t("usuarios").find((u) => u.id === id) || null : null;
      return demo.usuario;
    }
    await real.cargar();
    return real.cargarPerfil();
  },
  select: (t, f, o) => B.select(t, f, o),
  async uno(t, id) { return (await B.select(t, { id }))[0] || null; },
  insert: (t, f) => B.insert(t, f),
  update: (t, id, c) => B.update(t, id, c),
  upsert: (t, f, c) => B.upsert(t, f, c),
  remove: (t, id) => B.remove(t, id),
  rpc: (n, a) => B.rpc(n, a),
  subir: (b, blob, nombre) => B.subir(b, blob, nombre),
  url: (b, p) => B.url(b, p),
  entrar: (e, p) => B.entrar(e, p),
  salir: () => B.salir(),
  recuperar: (e) => (DEMO ? Promise.resolve() : real.recuperar(e)),
  cambiarPass: (p) => (DEMO ? Promise.resolve() : real.cambiarPass(p)),
  // Alta de usuarios (dirección). En real usa una función del servidor que envía la invitación por email.
  async invitar(d) {
    if (!DEMO) return real.invitar(d);
    demo.comprobar("usuarios");
    if (demo.t("usuarios").some((u) => u.email.toLowerCase() === d.email.toLowerCase())) throw new Error("Ya existe un usuario con ese email");
    const [u] = await demo.insert("usuarios", { email: d.email, nombre: d.nombre, rol: d.rol, telefono: d.telefono || "", activo: true });
    if (d.rol === "familia" && d.nino_id) await demo.insert("familias", { usuario_id: u.id, nino_id: d.nino_id, parentesco: d.parentesco || "" });
    return u;
  },
  reiniciarDemo: () => demo.reiniciar(),
  get cliente() { return DEMO ? null : real.sb; },

  // Cambios en tiempo real: refresca la pantalla cuando alguien publica algo
  alCambiar(cb) {
    if (DEMO) {
      window.addEventListener("storage", (e) => {
        if (e.key === CLAVE) { demo.cargar(); cb(); }
        if (e.key === "mg-demo-evento" && e.newValue) {
          try { const ev = JSON.parse(e.newValue); demo.cargar(); cb(ev); } catch (_) {}
        }
      });
      return;
    }
    const tablas = ["avisos", "mensajes", "diario", "meriendas", "actividades", "eventos_calendario", "autorizaciones", "salud_avisos"];
    let ch = real.sb.channel("cambios");
    tablas.forEach((t) => { ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, (p) => cb({ tabla: t, id: p.new && p.new.id, tipo: p.eventType })); });
    ch.subscribe();
  },
};

// ============================================================
//  CONFIGURACIÓN DE LA GUARDERÍA
//  Este es el ÚNICO archivo que tienes que tocar para adaptar
//  la app a otra guardería: nombre, colores, contacto y conexión.
// ============================================================
window.APP_CONFIG = {
  // --- Marca ---
  NOMBRE: "Mi Guardería",
  ESLOGAN: "Lo que pasa en clase, en tu móvil",
  // Logo: ruta a una imagen (png, jpg o svg). Vacío = se usa la inicial del nombre.
  LOGO: "",
  // Colores (formato #RRGGBB)
  COLOR_PRINCIPAL: "#E8775F", // botones, cabecera
  COLOR_SECUNDARIO: "#5BB5A2", // detalles y confirmaciones

  // --- Contacto (se muestra a las familias; vacío = no se muestra) ---
  TELEFONO: "",
  EMAIL: "",
  DIRECCION: "",
  HORARIO: "Lunes a viernes, de 7:30 a 17:30", // [verificar dato] pon vuestro horario real

  // --- Conexión con Supabase ---
  // Vacío = MODO DEMO: todo se guarda en este navegador con datos de ejemplo.
  SUPABASE_URL: "", // p. ej. "https://abcd1234.supabase.co"
  SUPABASE_ANON_KEY: "", // clave pública "anon" (NUNCA la service_role)

  // Clave pública VAPID para notificaciones push (ver README).
  VAPID_PUBLIC_KEY: "",
};

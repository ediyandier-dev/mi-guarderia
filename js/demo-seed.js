/* Datos de ejemplo para el MODO DEMO.
 * Personas y datos inventados. Las fotos son ilustraciones, no niños reales.
 * Contraseña de todas las cuentas demo: demo1234 */
import { hoyISO, sumaDias } from "./ui.js";

const svg = (cuerpo, fondo) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${fondo}"/>${cuerpo}</svg>`);

// PDF mínimo válido con unas líneas de texto (para recibos y documentos de ejemplo)
function pdf(lineas) {
  const limpiar = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[()\\]/g, "");
  const texto = lineas.map((l, i) => `BT /F1 ${i === 0 ? 18 : 12} Tf 60 ${770 - i * 26} Td (${limpiar(l)}) Tj ET`).join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const pos = [];
  objs.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return "data:application/pdf;base64," + btoa(out);
}

const FIRMA = svg('<path d="M40 260c40-60 70-120 90-90s-30 110 10 100 50-90 80-80 10 80 40 70 40-40 60-30 30 20 50 10" fill="none" stroke="#1f2a44" stroke-width="7" stroke-linecap="round"/>', "#ffffff");

export function crearDatosDemo() {
  const hoy = hoyISO();
  const ayer = sumaDias(hoy, -1);
  const [y, m] = hoy.split("-").map(Number);
  const navidad = m >= 7 ? y : y - 1; // curso escolar actual
  const sig = navidad + 1;
  const ts = (fecha, hora) => new Date(`${fecha}T${hora}:00`).toISOString();

  const U = {
    dir: "u-direccion", profe: "u-profe", ana: "u-ana", javier: "u-javier", sofia: "u-sofia",
  };
  const C = "c-ositos";
  const N = { lucas: "n-lucas", martina: "n-martina", hugo: "n-hugo" };

  const usuarios = [
    { id: U.dir, email: "direccion@demo.es", nombre: "Carmen López", rol: "direccion", telefono: "", activo: true },
    { id: U.profe, email: "profe@demo.es", nombre: "Laura Martín", rol: "profesora", telefono: "", activo: true },
    { id: U.ana, email: "familia.lucas@demo.es", nombre: "Ana García", rol: "familia", telefono: "", activo: true },
    { id: U.javier, email: "familia.martina@demo.es", nombre: "Javier Ruiz", rol: "familia", telefono: "", activo: true },
    { id: U.sofia, email: "familia.hugo@demo.es", nombre: "Sofía Pérez", rol: "familia", telefono: "", activo: true },
  ];
  const clases = [{ id: C, nombre: "Los Ositos", descripcion: "1 a 2 años", profesora_id: U.profe }];
  const ninos = [
    { id: N.lucas, nombre: "Lucas", apellidos: "García", fecha_nacimiento: "2025-03-10", clase_id: C, alergias: "", notas: "" },
    { id: N.martina, nombre: "Martina", apellidos: "Ruiz", fecha_nacimiento: "2024-11-02", clase_id: C, alergias: "Proteína de leche de vaca", notas: "" },
    { id: N.hugo, nombre: "Hugo", apellidos: "Pérez", fecha_nacimiento: "2025-01-20", clase_id: C, alergias: "", notas: "" },
  ];
  const familias = [
    { id: "f1", usuario_id: U.ana, nino_id: N.lucas, parentesco: "Madre" },
    { id: "f2", usuario_id: U.javier, nino_id: N.martina, parentesco: "Padre" },
    { id: "f3", usuario_id: U.sofia, nino_id: N.hugo, parentesco: "Madre" },
  ];

  const avisos = [
    {
      id: "a1", clase_id: null, urgente: true, autor_id: U.dir, publicado_en: ts(ayer, "09:00"), adjunto_path: null,
      titulo: "Horario de Navidad",
      cuerpo: `Os recordamos el horario de estas fiestas:\n\n• Desde el 22 de diciembre: servicios mínimos.\n• 24 y 31 de diciembre y 5 de enero: abrimos de 9:00 a 14:00.\n• 25 de diciembre, 1 y 6 de enero: cerrado.\n\nEl día antes de cada fecha os llegará un recordatorio a las 20:00.`,
    },
    {
      id: "a2", clase_id: C, urgente: false, autor_id: U.profe, publicado_en: ts(sumaDias(hoy, -3), "16:30"), adjunto_path: null,
      titulo: "Ropa de cambio en la mochila",
      cuerpo: "Con el frío, necesitamos que cada peque tenga en la mochila un cambio completo: body, pantalón, calcetines y una sudadera. Marcad todo con su nombre, por favor.",
    },
    {
      id: "a3", clase_id: C, urgente: false, autor_id: U.profe, publicado_en: ts(hoy, "08:15"), adjunto_path: null,
      titulo: "Fiesta de Navidad en clase",
      cuerpo: "Haremos una pequeña fiesta en clase. Si podéis, traed a vuestro peque con algo rojo o verde. ¡No hace falta comprar nada!",
    },
  ];
  const lecturas_avisos = [{ id: "l1", aviso_id: "a2", usuario_id: U.ana, leido_en: ts(sumaDias(hoy, -3), "18:02") }];

  const ev = (id, fecha, tipo, titulo, extra = {}) => ({ id, clase_id: null, fecha, fecha_fin: null, tipo, titulo, descripcion: "", hora_inicio: null, hora_fin: null, ...extra });
  const eventos_calendario = [
    ev("e1", `${navidad}-12-22`, "servicios_minimos", "Servicios mínimos", { fecha_fin: `${sig}-01-07`, descripcion: "La guardería funciona con servicios mínimos durante las fiestas." }),
    ev("e2", `${navidad}-12-24`, "horario_especial", "Nochebuena: horario reducido", { hora_inicio: "09:00", hora_fin: "14:00" }),
    ev("e3", `${navidad}-12-25`, "cierre", "Navidad: cerrado"),
    ev("e4", `${navidad}-12-31`, "horario_especial", "Nochevieja: horario reducido", { hora_inicio: "09:00", hora_fin: "14:00" }),
    ev("e5", `${sig}-01-01`, "cierre", "Año Nuevo: cerrado"),
    ev("e6", `${sig}-01-05`, "horario_especial", "Víspera de Reyes: horario reducido", { hora_inicio: "09:00", hora_fin: "14:00" }),
    ev("e7", `${sig}-01-06`, "cierre", "Reyes: cerrado"),
    ev("e8", sumaDias(hoy, 2), "evento", "Fiesta de Navidad en clase", { clase_id: C, hora_inicio: "10:30", hora_fin: "11:30", descripcion: "Venid con algo rojo o verde." }),
  ];

  // Ilustraciones de ejemplo (no son fotos de niños)
  const archivos = {
    "fotos/demo-1": svg('<circle cx="120" cy="140" r="70" fill="#F7B267"/><circle cx="270" cy="120" r="55" fill="#7AC9B7"/><circle cx="210" cy="270" r="80" fill="#E8775F"/><circle cx="90" cy="300" r="40" fill="#8E9AE6"/><text x="200" y="380" font-size="26" text-anchor="middle" font-family="sans-serif" fill="#7a5c4a">Pintura de dedos</text>', "#FFF3E6"),
    "fotos/demo-2": svg('<rect x="70" y="210" width="80" height="80" rx="10" fill="#E8775F"/><rect x="160" y="210" width="80" height="80" rx="10" fill="#5BB5A2"/><rect x="250" y="210" width="80" height="80" rx="10" fill="#F2C14E"/><rect x="115" y="125" width="80" height="80" rx="10" fill="#8E9AE6"/><rect x="205" y="125" width="80" height="80" rx="10" fill="#C774B5"/><rect x="160" y="40" width="80" height="80" rx="10" fill="#4FA3D1"/><text x="200" y="350" font-size="26" text-anchor="middle" font-family="sans-serif" fill="#4b5563">Torre de bloques</text>', "#EEF6FF"),
    "fotos/demo-3": svg('<path d="M90 280 L200 100 L310 280 Z" fill="#7AC9B7"/><rect x="185" y="280" width="30" height="40" fill="#8B5E3C"/><circle cx="200" cy="95" r="14" fill="#F2C14E"/><circle cx="160" cy="200" r="9" fill="#E8775F"/><circle cx="235" cy="235" r="9" fill="#8E9AE6"/><circle cx="210" cy="170" r="9" fill="#F7B267"/><text x="200" y="370" font-size="26" text-anchor="middle" font-family="sans-serif" fill="#3f6b5f">Decoramos el árbol</text>', "#F1FAF6"),
    "fotos/demo-4": svg('<rect x="110" y="110" width="180" height="140" rx="12" fill="#F7B267"/><path d="M200 110 v140" stroke="#fff" stroke-width="6"/><circle cx="160" cy="300" r="22" fill="#E8775F"/><circle cx="240" cy="300" r="22" fill="#5BB5A2"/><text x="200" y="375" font-size="26" text-anchor="middle" font-family="sans-serif" fill="#7a5c4a">Hora del cuento</text>', "#FFF8EC"),
    "documentos/recibo-dic": pdf(["Recibo de ejemplo", "Mensualidad de diciembre", "Importe: 280,00 EUR (dato de ejemplo)", "Estado: pagado", "Documento generado para la demo"]),
    "documentos/normas": pdf(["Normas de la guarderia (ejemplo)", "1. Horario de entrada y salida.", "2. Cada peque trae su merienda de casa.", "3. Avisad si vuestro peque tiene fiebre.", "4. Ropa de cambio marcada con su nombre."]),
    "documentos/calendario": pdf(["Calendario de Navidad (ejemplo)", "22 dic: servicios minimos", "24 y 31 dic, 5 ene: 9:00 a 14:00", "25 dic, 1 y 6 ene: cerrado"]),
  };

  const actividades = [
    { id: "act1", clase_id: C, fecha: hoy, titulo: "Pintamos con los dedos", descripcion: "Hemos experimentado con pintura de dedos de colores. ¡Algunos acabaron pintados hasta las orejas! Trabajamos la motricidad y los colores.", autor_id: U.profe, creado_en: ts(hoy, "11:20") },
    { id: "act2", clase_id: C, fecha: hoy, titulo: "Decoramos el árbol de Navidad", descripcion: "Entre todos hemos colgado bolas y estrellas de cartulina en el árbol de la clase.", autor_id: U.profe, creado_en: ts(hoy, "12:05") },
    { id: "act3", clase_id: C, fecha: ayer, titulo: "Hora del cuento", descripcion: "Hemos leído un cuento de animales y hemos imitado sus sonidos.", autor_id: U.profe, creado_en: ts(ayer, "10:40") },
  ];
  const actividad_fotos = [
    { id: "ft1", actividad_id: "act1", path: "fotos/demo-1" },
    { id: "ft2", actividad_id: "act1", path: "fotos/demo-2" },
    { id: "ft3", actividad_id: "act2", path: "fotos/demo-3" },
    { id: "ft4", actividad_id: "act3", path: "fotos/demo-4" },
  ];
  const foto_ninos = [
    { id: "fn1", foto_id: "ft1", nino_id: N.lucas },
    { id: "fn2", foto_id: "ft1", nino_id: N.martina },
    { id: "fn3", foto_id: "ft2", nino_id: N.lucas },
    { id: "fn4", foto_id: "ft3", nino_id: N.martina },
    { id: "fn5", foto_id: "ft4", nino_id: N.lucas },
    { id: "fn6", foto_id: "ft4", nino_id: N.martina },
  ];

  const diario = [
    { id: "d1", nino_id: N.lucas, fecha: hoy, siestas: [{ inicio: "12:30", fin: "14:00" }], panales: [{ hora: "10:15", tipo: "pipi" }, { hora: "13:50", tipo: "caca" }], animo: "feliz", observaciones: "Ha jugado mucho con los bloques y ha compartido con sus compañeros.", autor_id: U.profe },
    { id: "d2", nino_id: N.martina, fecha: hoy, siestas: [{ inicio: "12:45", fin: "13:30" }], panales: [{ hora: "11:00", tipo: "pipi" }], animo: "tranquilo", observaciones: "", autor_id: U.profe },
    { id: "d3", nino_id: N.lucas, fecha: ayer, siestas: [{ inicio: "12:40", fin: "14:10" }], panales: [{ hora: "10:30", tipo: "ambos" }, { hora: "15:00", tipo: "pipi" }], animo: "cansado", observaciones: "Estaba algo cansado por la tarde.", autor_id: U.profe },
  ];
  const meriendas = [
    { id: "m1", nino_id: N.lucas, fecha: hoy, que_trajo: "Plátano y galletas", cuanto: "toda", observaciones: "", autor_id: U.profe },
    { id: "m2", nino_id: N.martina, fecha: hoy, que_trajo: "Compota de manzana", cuanto: "mitad", observaciones: "Prefirió jugar.", autor_id: U.profe },
    { id: "m3", nino_id: N.lucas, fecha: ayer, que_trajo: "Pan con aceite", cuanto: "poco", observaciones: "", autor_id: U.profe },
  ];
  const mensajes = [
    { id: "ms1", nino_id: N.lucas, autor_id: U.profe, cuerpo: "Hoy Lucas ha dicho una palabra nueva: «agua». ¡Qué ilusión nos ha hecho!", creado_en: ts(hoy, "13:10") },
    { id: "ms2", nino_id: N.martina, autor_id: U.profe, cuerpo: "Martina se ha quedado sin pañales en la mochila. Mañana traed un paquete, por favor.", creado_en: ts(ayer, "16:00") },
  ];

  const aut = (id, nino, tipo, titulo, estado, extra = {}) => ({ id, nino_id: nino, tipo, titulo, descripcion: "", datos: {}, estado, origen: "guarderia", autor_id: U.dir, creado_en: ts(sumaDias(hoy, -20), "09:00"), firma: null, firmante_nombre: null, respondida_por: null, respondida_en: null, ...extra });
  const firmada = (u, nombre) => ({ firma: FIRMA, firmante_nombre: nombre, respondida_por: u, respondida_en: ts(sumaDias(hoy, -19), "20:15") });
  const textoImagen = "Autorizo a la guardería a hacer fotos de mi hijo/a durante las actividades y a compartirlas SOLO con su familia a través de esta app. No se publicarán en redes sociales ni webs.";
  const autorizaciones = [
    aut("au1", N.lucas, "imagen", "Uso de fotos en la app", "aceptada", { descripcion: textoImagen, ...firmada(U.ana, "Ana García") }),
    aut("au2", N.martina, "imagen", "Uso de fotos en la app", "aceptada", { descripcion: textoImagen, ...firmada(U.javier, "Javier Ruiz") }),
    aut("au3", N.hugo, "imagen", "Uso de fotos en la app", "pendiente", { descripcion: textoImagen }),
    aut("au4", N.lucas, "excursion", "Visita a la granja escuela", "pendiente", { descripcion: "Salida en autobús por la mañana. Volvemos antes de la siesta.", datos: { fecha: sumaDias(hoy, 30), lugar: "Granja escuela (ejemplo)" } }),
    aut("au5", N.martina, "excursion", "Visita a la granja escuela", "pendiente", { descripcion: "Salida en autobús por la mañana. Volvemos antes de la siesta.", datos: { fecha: sumaDias(hoy, 30), lugar: "Granja escuela (ejemplo)" } }),
    aut("au6", N.hugo, "excursion", "Visita a la granja escuela", "pendiente", { descripcion: "Salida en autobús por la mañana. Volvemos antes de la siesta.", datos: { fecha: sumaDias(hoy, 30), lugar: "Granja escuela (ejemplo)" } }),
    aut("au7", N.lucas, "recogida", "Recogida: Pilar García (abuela)", "aceptada", { origen: "familia", autor_id: U.ana, datos: { nombre: "Pilar García", dni: "00000000T", parentesco: "Abuela", desde: hoy, hasta: sumaDias(hoy, 7) }, ...firmada(U.ana, "Ana García") }),
    aut("au8", N.martina, "medicacion", "Medicación: jarabe para la tos", "aceptada", { origen: "familia", autor_id: U.javier, datos: { medicamento: "Jarabe para la tos (ejemplo)", dosis: "Según receta del pediatra", horario: "13:00", desde: sumaDias(hoy, -1), hasta: sumaDias(hoy, 3) }, ...firmada(U.javier, "Javier Ruiz") }),
  ];

  const pagos = [];
  [[N.lucas, "l"], [N.martina, "m"], [N.hugo, "h"]].forEach(([n, k]) => {
    pagos.push({ id: "p-dic-" + k, nino_id: n, concepto: "Mensualidad diciembre", mes: `${navidad}-12-01`, importe: 280, estado: "pagado", fecha_pago: `${navidad}-12-03`, recibo_path: "documentos/recibo-dic", notas: "Importe de ejemplo" });
    pagos.push({ id: "p-ene-" + k, nino_id: n, concepto: "Mensualidad enero", mes: `${sig}-01-01`, importe: 280, estado: "pendiente", fecha_pago: null, recibo_path: null, notas: "Importe de ejemplo" });
  });
  const documentos = [
    { id: "doc1", clase_id: null, nino_id: null, titulo: "Normas de la guardería", descripcion: "Horarios, meriendas, salud y ropa.", path: "documentos/normas", nombre_archivo: "normas.pdf", creado_en: ts(sumaDias(hoy, -40), "10:00") },
    { id: "doc2", clase_id: null, nino_id: null, titulo: "Calendario de Navidad", descripcion: "Cierres y horarios especiales.", path: "documentos/calendario", nombre_archivo: "calendario-navidad.pdf", creado_en: ts(ayer, "09:00") },
  ];
  const salud_avisos = [
    { id: "s1", nino_id: N.hugo, fecha: ayer, hora: "11:00", tipo: "fiebre", temperatura: 37.8, descripcion: "Algo decaído. Le hemos dado agua y le hemos dejado descansar.", accion: "Avisada la familia por teléfono", autor_id: U.profe, creado_en: ts(ayer, "11:05") },
    { id: "s2", nino_id: N.martina, fecha: ayer, hora: "13:00", tipo: "medicacion_dada", temperatura: null, descripcion: "Jarabe para la tos según autorización.", accion: "", autor_id: U.profe, creado_en: ts(ayer, "13:02") },
  ];
  const vacunas = [
    { id: "v1", nino_id: N.martina, vacuna: "Calendario de los 12 meses", fecha: "2025-11-05", proxima: null, notas: "Según cartilla (dato de ejemplo)" },
    { id: "v2", nino_id: N.lucas, vacuna: "Calendario de los 6 meses", fecha: "2025-09-12", proxima: null, notas: "Según cartilla (dato de ejemplo)" },
  ];

  return {
    tablas: { usuarios, clases, ninos, familias, avisos, lecturas_avisos, eventos_calendario, actividades, actividad_fotos, foto_ninos, diario, meriendas, mensajes, autorizaciones, pagos, documentos, salud_avisos, vacunas, suscripciones_push: [] },
    archivos,
  };
}

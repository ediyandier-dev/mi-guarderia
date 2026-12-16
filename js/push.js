/* Service worker, notificaciones push e instalación en el móvil. */
import { CFG } from "./ui.js";
import { db } from "./data.js";

let registro = null;
let eventoInstalar = null;

export async function registrarSW() {
  if (!("serviceWorker" in navigator)) return null;
  try { registro = await navigator.serviceWorker.register("sw.js"); } catch (_) { registro = null; }
  return registro;
}

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); eventoInstalar = e; });

export const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const estaInstalada = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const puedeInstalar = () => !!eventoInstalar;
export async function instalar() {
  if (!eventoInstalar) return false;
  eventoInstalar.prompt();
  const r = await eventoInstalar.userChoice;
  eventoInstalar = null;
  return r.outcome === "accepted";
}

export const pushSoportado = () => "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
export const permisoPush = () => ("Notification" in window ? Notification.permission : "unsupported");

function b64aUint8(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Activa las notificaciones y guarda la suscripción del móvil en el servidor
export async function activarPush() {
  if (!pushSoportado()) {
    throw new Error(esIOS() && !estaInstalada()
      ? "En iPhone, primero añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde ahí."
      : "Este navegador no admite notificaciones.");
  }
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") throw new Error("Has bloqueado las notificaciones. Actívalas en los ajustes del navegador.");
  const reg = registro || (await navigator.serviceWorker.ready);
  if (db.demo) return true; // en la demo las notificaciones son locales
  if (!CFG.VAPID_PUBLIC_KEY) throw new Error("Falta configurar VAPID_PUBLIC_KEY en config.js.");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aUint8(CFG.VAPID_PUBLIC_KEY) });
  const j = sub.toJSON();
  await db.rpc("guardar_suscripcion", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_dispositivo: navigator.userAgent.slice(0, 120) });
  return true;
}

// Notificación local (modo demo o con la app abierta)
export async function notificarLocal(title, body, url = "./") {
  if (permisoPush() !== "granted") return;
  const reg = registro || (await navigator.serviceWorker?.getRegistration());
  if (reg) reg.showNotification(title, { body, icon: "icons/icon-192.png", tag: "local-" + Date.now(), data: { url } });
}

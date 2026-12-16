// Prueba de extremo a extremo del MODO DEMO con Playwright (ya instalado en el entorno).
// Uso: node tests/e2e.cjs            → todas las pruebas
//      node tests/e2e.cjs privacidad → solo las que contienen esa palabra
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const path = require("path");

const PUERTO = 8700 + Math.floor(Math.random() * 200);
const URL = `http://localhost:${PUERTO}/`;
const filtro = process.argv[2] || "";
const pruebas = [];
const prueba = (nombre, fn) => pruebas.push({ nombre, fn });
const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperaba ${JSON.stringify(b)}, llegó ${JSON.stringify(a)}`); };

async function entrar(page, email) {
  await page.goto(URL);
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(URL);
  await page.click(`[data-demo="${email}"]`);
  await page.waitForSelector("main h1");
}
const consulta = (page, fn) => page.evaluate(`(async () => { const { db } = await import("/js/data.js"); return (${fn})(db); })()`);

prueba("privacidad: la familia de Lucas solo ve a Lucas y no puede escribir", async (page) => {
  await entrar(page, "familia.lucas@demo.es");
  const r = await consulta(page, `async (db) => {
    let insert = "permitido"; try { await db.insert("avisos", { titulo: "x", cuerpo: "y" }); } catch (e) { insert = "bloqueado"; }
    return { ninos: (await db.select("ninos")).map((n) => n.nombre), insert };
  }`);
  igual(r, { ninos: ["Lucas"], insert: "bloqueado" }, "familia de Lucas");
});

prueba("privacidad: sin permiso de imagen, la familia de Hugo no ve fotos", async (page) => {
  await entrar(page, "familia.hugo@demo.es");
  igual(await consulta(page, `async (db) => (await db.select("actividad_fotos")).length`), 0, "fotos de Hugo");
});

prueba("avisos: la familia marca un aviso como leído", async (page) => {
  await entrar(page, "familia.martina@demo.es");
  await page.goto(URL + "#/avisos/a1");
  await page.click("[data-leido]");
  await page.waitForSelector("text=✓ Leído");
});

prueba("clase: Hugo sale bloqueado al etiquetar fotos", async (page) => {
  await entrar(page, "profe@demo.es");
  await page.goto(URL + "#/clase");
  await page.click("[data-nueva-act]");
  await page.setInputFiles("[data-fotos]", path.join(__dirname, "..", "icons", "icon-192.png"));
  await page.waitForSelector('[data-lista-fotos] input[data-n="n-hugo"]');
  igual(await page.$eval('[data-lista-fotos] input[data-n="n-hugo"]', (e) => e.disabled), true, "Hugo bloqueado");
});

(async () => {
  const raiz = path.join(__dirname, "..");
  const servidor = spawn("python3", ["-m", "http.server", String(PUERTO)], { cwd: raiz, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const navegador = await chromium.launch();
  let fallos = 0;
  try {
    for (const p of pruebas.filter((x) => x.nombre.includes(filtro))) {
      const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      const errores = [];
      page.on("pageerror", (e) => errores.push(e.message));
      try {
        await page.goto(URL); await page.evaluate(() => localStorage.clear());
        await p.fn(page);
        if (errores.length) throw new Error("Errores en la página: " + errores.join(" | "));
        console.log("✓ " + p.nombre);
      } catch (e) { fallos++; console.log("✗ " + p.nombre + "\n   " + e.message.split("\n")[0]); }
      await ctx.close();
    }
  } finally { await navegador.close(); servidor.kill(); }
  process.exit(fallos ? 1 : 0);
})();

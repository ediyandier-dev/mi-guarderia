/* Panel de firma con el dedo (o ratón). Devuelve la firma como imagen PNG. */
export const firmaHTML = `
  <div class="firma-caja"><canvas aria-label="Zona para firmar"></canvas><div class="linea"></div><div class="pista">Firma aquí con el dedo</div></div>
  <div style="text-align:right;margin-top:.3rem"><button type="button" class="btn borde peq" data-borrar-firma>Borrar firma</button></div>`;

export function activarFirma(cont) {
  const canvas = cont.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  let trazos = 0, dibujando = false, ultimo = null;

  function ajustar() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1f2a44";
    trazos = 0;
  }
  requestAnimationFrame(ajustar);

  const punto = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); dibujando = true; ultimo = punto(e); ctx.beginPath(); ctx.arc(ultimo.x, ultimo.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = "#1f2a44"; ctx.fill(); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dibujando) return;
    const p = punto(e);
    ctx.beginPath(); ctx.moveTo(ultimo.x, ultimo.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ultimo = p; trazos++;
  });
  const fin = () => { dibujando = false; };
  canvas.addEventListener("pointerup", fin);
  canvas.addEventListener("pointercancel", fin);
  const borrar = cont.querySelector("[data-borrar-firma]");
  if (borrar) borrar.onclick = () => { ctx.clearRect(0, 0, canvas.width, canvas.height); trazos = 0; };

  return {
    vacia: () => trazos < 5,
    // PNG reducido con fondo blanco (ocupa poco)
    imagen() {
      const w = 500, h = Math.round((canvas.height / canvas.width) * w) || 170;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
      x.drawImage(canvas, 0, 0, w, h);
      return c.toDataURL("image/png");
    },
  };
}

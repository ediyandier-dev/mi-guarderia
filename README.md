# Mi Guardería · App para guarderías y familias

App web que se instala en el móvil (PWA). La guardería publica y las familias consultan.

- **Guardería** (dirección y profesoras): avisos, calendario, actividades con fotos, diario, merienda, mensajes, autorizaciones, pagos, documentos y salud.
- **Familias**: solo leen. Lo único que pueden hacer es pulsar «Leído», firmar autorizaciones y descargar documentos.

👉 **Demo publicada:** https://ediyandier-dev.github.io/mi-guarderia/ (cuando actives GitHub Pages, mira el apartado 3)

---

## 1. Pruébala ya (modo demo)

Si `config.js` no tiene datos de Supabase, la app arranca en **modo demo**. Todo se guarda en tu navegador con datos de ejemplo.

En la pantalla de entrada tienes botones para entrar con un toque:

| Botón | Qué verás |
|---|---|
| Dirección | Todo, más **Gestión** (clases, niños, familias) y la creación de cobros |
| Profesora | Diario rápido de la clase, actividades con fotos, avisos y mensajes |
| Familia de Lucas / Martina / Hugo | Solo lo de su peque |

La contraseña de todas las cuentas es `demo1234`.

**Truco:** abre dos pestañas, una como Profesora y otra como Familia. Si publicas un aviso en una, la otra se actualiza sola.

**Fíjate en Hugo:** su familia no ha firmado el permiso de fotos. La profe no puede etiquetarlo en ninguna foto y su familia no ve ninguna. Entra como «Familia de Hugo», ve a **Más → Autorizaciones** y fírmalo.

---

## 2. Ejecutarla en tu ordenador

Necesitas Python (viene en Mac y Linux) o Node.js.

```bash
git clone https://github.com/ediyandier-dev/mi-guarderia.git
cd mi-guarderia
python3 -m http.server 8080      # o bien: npx serve .
```

Abre http://localhost:8080 en el navegador.

> No vale abrir el `index.html` con doble clic: los navegadores bloquean las apps así. Usa siempre uno de esos comandos.

**Comprobar que todo está bien** (antes de subir cambios):
```bash
scripts/lint.sh          # revisa que el JavaScript no tenga errores de escritura
node tests/e2e.cjs       # prueba la demo en un navegador (necesita Playwright y Python)
```

---

## 3. Publicarla gratis en GitHub Pages

1. El repositorio se creó **privado**. GitHub Pages gratis solo funciona con repos públicos.
   Ve a https://github.com/ediyandier-dev/mi-guarderia/settings → abajo del todo, **Danger Zone** → **Change visibility** → **Public**.
   *Es seguro:* el código no tiene contraseñas y los datos de los niños están en Supabase, no en GitHub.
2. Ve a https://github.com/ediyandier-dev/mi-guarderia/settings/pages
3. En **Source** elige **Deploy from a branch**. En **Branch** elige `main` y la carpeta `/ (root)`. Pulsa **Save**.
4. En un par de minutos estará en https://ediyandier-dev.github.io/mi-guarderia/

Cada vez que subas cambios a `main` se vuelve a publicar sola.

---

## 4. Adaptarla a cualquier guardería

Solo tienes que tocar **un archivo**: `config.js`.

```js
NOMBRE: "Mi Guardería",
COLOR_PRINCIPAL: "#E8775F",
COLOR_SECUNDARIO: "#5BB5A2",
LOGO: "",          // p. ej. "icons/logo.png"
TELEFONO: "", EMAIL: "", DIRECCION: "", HORARIO: "...",
```

Para que el nombre salga también al instalarla en el móvil, cámbialo además en `manifest.webmanifest` (`name` y `short_name`). Si quieres, sustituye los iconos de la carpeta `icons/` por los de la guardería, con los mismos nombres y tamaños.

---

## 5. Pasar a modo real con Supabase (datos reales y seguros)

Supabase es la base de datos. Tiene un plan gratuito; consulta sus límites actuales en https://supabase.com/pricing [verificar dato].

### 5.1 Crear el proyecto y la base de datos
1. Crea una cuenta y un proyecto en https://supabase.com/dashboard/new. Como región elige **Europe (Frankfurt o Paris)**: los datos de menores deben quedarse en la UE.
2. Ve a **SQL Editor → New query**, pega todo el contenido de `supabase/schema.sql` y pulsa **Run**.
3. (Opcional) Pega `supabase/seed.sql` y pulsa **Run**. Crea los datos de ejemplo: una clase, tres niños, avisos y el calendario de Navidad.

### 5.2 Configurar el acceso
En **Authentication → Sign In / Providers**:
- **Desactiva «Allow new users to sign up»**. Así nadie puede registrarse por su cuenta: solo entra quien invite la guardería.
- Deja activado **Email**.

En **Authentication → URL Configuration**:
- **Site URL**: `https://ediyandier-dev.github.io/mi-guarderia/`
- **Redirect URLs**: añade la misma dirección.

(Opcional) En **Authentication → Emails** puedes traducir al español los emails de invitación y de recuperar contraseña.

### 5.3 Crear la cuenta de dirección (la primera)
1. **Authentication → Users → Add user → Create new user**: escribe tu email y una contraseña, y marca **Auto Confirm User**.
2. En **SQL Editor** ejecuta, con tu email:
   ```sql
   update public.usuarios set rol = 'direccion', nombre = 'Tu nombre' where email = 'tu@email.com';
   ```

### 5.4 Conectar la app
En **Project Settings → API** copia la **Project URL** y la clave **anon public** en `config.js`:
```js
SUPABASE_URL: "https://xxxx.supabase.co",
SUPABASE_ANON_KEY: "eyJ...",
```
⚠️ Nunca pongas la clave `service_role` en `config.js`.

Sube el cambio a GitHub. Entra con tu cuenta de dirección y ve a **Más → Gestión** para crear clases, niños y familias.

### 5.5 Dar de alta a las familias (función «invitar»)
Al dar de alta a una familia, la app le envía un email para que cree su contraseña. Para eso hace falta desplegar la función `invitar`:

1. Ve a **Edge Functions → Deploy a new function → Via Editor**.
2. Ponle de nombre `invitar`, pega el contenido de `supabase/functions/invitar/index.ts` y pulsa **Deploy**.
3. En **Edge Functions → Secrets** añade `APP_URL` = `https://ediyandier-dev.github.io/mi-guarderia/`

### 5.6 Notificaciones push
1. Genera tus claves de notificaciones (solo una vez) en tu ordenador:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Pega la **Public Key** en `config.js` → `VAPID_PUBLIC_KEY`.
3. En **Edge Functions → Secrets** añade:
   - `VAPID_PUBLIC_KEY`: la pública
   - `VAPID_PRIVATE_KEY`: la privada (no la compartas con nadie)
   - `VAPID_SUBJECT`: `mailto:email-de-la-guarderia@ejemplo.com`
   - `PUSH_SECRET`: una clave larga que te inventes
   - `APP_URL`: la dirección de la app
   - `APP_NOMBRE`: el nombre de la guardería
4. Crea otra función, `push`, con el contenido de `supabase/functions/push/index.ts`. En sus ajustes **desactiva «Verify JWT»**: la llama la base de datos con `PUSH_SECRET`, no un usuario.
5. Abre `supabase/automatizaciones.sql` y cambia las dos líneas marcadas con 👉: la URL de tu proyecto y la misma `PUSH_SECRET`. Pégalo en **SQL Editor** y pulsa **Run**.

Desde ese momento:
- Aviso nuevo, mensaje, aviso de salud o autorización pendiente → notificación a las familias que corresponda.
- El día antes de cada cierre, horario especial o evento → recordatorio **a las 20:00 hora de España**. Funciona igual en horario de invierno y de verano.
- Las notificaciones **nunca** llevan datos del niño: solo dicen «Tienes un aviso nuevo».

Cada familia activa las notificaciones en **Más → Ajustes → Activar notificaciones**.
**En iPhone** solo funcionan si primero añade la app a la pantalla de inicio (Safari → Compartir → Añadir a pantalla de inicio) y la abre desde ahí.

Alternativa por terminal, si prefieres la Supabase CLI:
```bash
npx supabase login
npx supabase link --project-ref TU_REF
npx supabase functions deploy invitar
npx supabase functions deploy push --no-verify-jwt
npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:... PUSH_SECRET=... APP_URL=... APP_NOMBRE="Mi Guardería"
```

---

## 6. Qué hace cada archivo

| Archivo | Para qué sirve |
|---|---|
| `config.js` | Nombre, colores, contacto y conexión. **El único que tocas para adaptarla.** |
| `index.html` | La página base (vacía). Todo lo pinta JavaScript. |
| `manifest.webmanifest` | Nombre e iconos al instalarla en el móvil |
| `sw.js` | Hace que cargue sin conexión y recibe las notificaciones |
| `css/app.css` | Todo el diseño (móvil primero) |
| `js/app.js` | Arranque, entrada, menú inferior y navegación |
| `js/data.js` | Habla con la base de datos (demo o Supabase) |
| `js/demo-seed.js` | Datos de ejemplo de la demo |
| `js/ui.js`, `js/comun.js` | Piezas reutilizables: fechas, iconos, ventanas, tarjetas |
| `js/firma.js` | Recuadro para firmar con el dedo |
| `js/push.js` | Activar notificaciones e instalar la app |
| `js/views/inicio.js` | Inicio: urgentes, estado de hoy, recordatorio de mañana y resumen |
| `js/views/avisos.js` | Avisos con «Leído» y la lista de quién lo ha leído |
| `js/views/calendario.js` | Calendario mensual, festivos, cierres y horarios |
| `js/views/peque.js` | «Mi peque» (familias): diario, merienda y fotos del día |
| `js/views/clase.js` | «Clase» (profesoras): diario rápido, ficha del niño y actividades con fotos |
| `js/views/mas.js` | Mensajes, autorizaciones, pagos, documentos, salud y ajustes |
| `js/views/gestion.js` | Gestión (dirección): clases, niños, familias y equipo |
| `supabase/schema.sql` | Tablas, permisos (RLS), funciones y almacenamiento privado |
| `supabase/seed.sql` | Datos de ejemplo para el modo real |
| `supabase/automatizaciones.sql` | Activa las notificaciones automáticas y el recordatorio de las 20:00 |
| `supabase/functions/push` | Envía las notificaciones |
| `supabase/functions/invitar` | Da de alta a las familias por email |

---

## 7. Cómo probar cada sección

1. **Inicio**: urgente en rojo arriba, estado de hoy (abierto, cerrado o horario especial), «Mañana…» si hay algo y el resumen del peque.
2. **Avisos**: como familia pulsa «Marcar como leído». Como profesora abre el mismo aviso y mira **Lecturas**.
3. **Calendario**: en diciembre verás el 25 en rojo y el 24 y el 31 en ámbar. Toca un día para ver el detalle. La profesora añade fechas con el botón «+».
4. **Actividades**: como profesora, **Clase → Nueva actividad**. Sube una foto y marca quién sale. Entra como esa familia y la verás; con otra familia, no.
5. **Diario**: **Clase → Diario de hoy**. Pulsa «Empieza la siesta», un pañal o un emoji. Se guarda solo.
6. **Merienda**: en la misma tarjeta, escribe qué trajo y elige «Toda», «La mitad», «Apenas la probó» o «No quiso». No hay menú porque cada peque trae la suya.
7. **Mensajes**: solo la profesora escribe (**Más → Mensajes → familia**). La familia solo lee.
8. **Autorizaciones**: la guardería pide (excursión o fotos) y la familia firma con el dedo. La familia también puede autorizar una recogida o una medicación, ya firmada.
9. **Pagos**: dirección crea los cobros, los marca como pagados y sube el recibo. La familia solo consulta y descarga.
10. **Salud**: la profesora registra fiebre, medicación dada o golpes. La familia ve la medicación autorizada, los avisos y las vacunas.

---

## 8. Privacidad (son menores)

- **Row Level Security** en todas las tablas. La base de datos comprueba cada lectura y escritura, así que aunque alguien manipule la web no puede ver datos ajenos.
- Una familia solo ve a su hijo, los avisos de su clase o generales y **las fotos en las que sale su hijo**. Tampoco sabe qué otros niños salen en esa foto.
- La base de datos **impide** etiquetar en una foto a un niño sin permiso de imagen firmado.
- Fotos y documentos en almacenamiento **privado**, con enlaces que caducan en 1 hora. Las fotos se reducen antes de subirlas, y así se eliminan los datos GPS de la cámara.
- Nadie puede retocar una firma una vez hecha.
- Las cuentas desactivadas dejan de ver todo al momento.
- Las notificaciones no contienen datos personales.

Antes de usarla con familias reales, revisa con vuestro asesor de protección de datos el texto de la autorización de imagen, la base legal y el registro de actividades de tratamiento. También si necesitáis firma con más validez que la firma manuscrita en pantalla [verificar con asesor RGPD].

## 9. Datos de ejemplo que debes revisar

- **Horario** en `config.js` (7:30 a 17:30): es de ejemplo [verificar dato].
- **Servicios mínimos**: empiezan el 22 de diciembre. En los datos de ejemplo terminan el 7 de enero, pero eso es una suposición [verificar dato]. Cámbialo en el calendario.
- Los **importes** de las mensualidades de la demo (280 €) son inventados.

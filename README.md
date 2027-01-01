# Viajes · 2027

Panel personal para registrar viajes en autobús, visualizar recorridos y consultar estadísticas detalladas.

## Estructura

- \`index.html\`: aplicación web.
- \`worker/src/index.js\`: proxy de descarga del GTFS de ALSA.
- \`worker/wrangler.toml\`: configuración de Cloudflare Workers.

## Google Sheets

La aplicación se conecta directamente con Google Sheets desde el navegador mediante Google Identity Services. Los viajes se guardan en la pestaña **Línea Regular** y los abonos en la pestaña **Abonos**. La autorización se realiza desde el botón **Conectar Google**.

No se necesita una cuenta de servicio de Google para la versión actual del panel.

## Conectar el GTFS oficial de ALSA

El buscador utiliza el feed oficial de ALSA publicado desde el Punto de Acceso Nacional español. El identificador de Mobility Database es \`mdb-2825\`; si esa descarga no está disponible, el Worker prueba el espejo actual del mismo feed en Transitland. La ficha de Mobility Database identifica ALSA como feed oficial y muestra cobertura en España, Andorra y Francia. [Ficha del feed](https://mobilitydatabase.org/feeds/gtfs/mdb-2825).

El Worker transmite el ZIP al navegador y la aplicación lo procesa en memoria con JSZip. No se guarda el ZIP en Google Sheets ni en una base de datos. El GTFS contiene **horarios programados**, no GPS en directo ni confirmación de los retrasos reales.

### 1. Desplegar el Worker en Cloudflare

Abre una terminal en la carpeta del proyecto y ejecuta:

\`\`\`bash
cd worker
npm install
npx wrangler login
npx wrangler secret put APP_ACCESS_KEY
npm run deploy
\`\`\`

Cuando Wrangler solicite el valor de \`APP_ACCESS_KEY\`, introduce una clave larga y aleatoria. No la publiques en GitHub ni la compartas en capturas. El Worker ya tiene configurado:

- Nombre: \`viajes-2027-api\`
- Origen web autorizado: \`https://enekituss.github.io\`

El Worker no necesita credenciales de Google para descargar el GTFS. La conexión de la hoja de cálculo se realiza directamente desde la web.

Al terminar \`npm run deploy\`, Wrangler mostrará la dirección pública de tu Worker. Será parecida a:

\`\`\`text
https://viajes-2027-api.TU-SUBDOMINIO.workers.dev
\`\`\`

### 2. Configurarlo en Viajes 2027

Entra en la web y abre **Ajustes → GTFS de ALSA**:

1. En **URL del servidor GTFS**, pega la dirección de tu Worker añadiendo \`/api\` al final. Ejemplo: \`https://viajes-2027-api.TU-SUBDOMINIO.workers.dev/api\`.
2. En **Clave de acceso del proxy**, pega exactamente el mismo valor que has guardado como \`APP_ACCESS_KEY\` en Cloudflare.
3. Pulsa **Guardar servidor GTFS**.
4. Pulsa **Probar conexión con GTFS de ALSA**.

La aplicación debe confirmar que ha cargado miles de paradas. Después, en **Añadir trayecto**, podrás elegir origen, destino, fecha y hora y pulsar **Buscar conexiones ALSA (GTFS)**.

### 3. Resolver errores habituales

- **HTTP 401 / Clave incorrecta:** el valor de la web no coincide con el secreto \`APP_ACCESS_KEY\` del Worker.
- **Error CORS / Origen no autorizado:** revisa que \`ALLOWED_ORIGIN\` sea exactamente \`https://enekituss.github.io\`, sin la ruta \`/Viajes-2027/\` ni una barra final.
- **No se ha podido descargar el GTFS:** el Worker intenta Mobility Database y después el espejo de Transitland. Si ambos fallan, prueba de nuevo más tarde.
- **El test funciona pero no hay conexiones:** comprueba la fecha y la hora del servicio; el GTFS no cubre todos los servicios especiales o cambios de última hora.

La clave que guardas en Ajustes se almacena localmente en ese navegador. No la añadas a archivos del repositorio.

## Estructura de datos

La pestaña **Línea Regular** conserva sus nueve columnas originales y amplía el registro con horarios, duración, distancia, países, paradas, retrasos, asiento, abono, coste, moneda, coordenadas, geometría de carretera y número de operador.

La pestaña **Abonos** registra nombre, precio, moneda, fechas de vigencia, duración, operador y notas.

Las estadísticas agrupan todas las empresas del grupo ALSA bajo **ALSA**.

## Atribución de datos

El feed procede del Punto de Acceso Nacional del Ministerio de Transportes (MITRAMS). Consulta [transportes.gob.es](https://www.transportes.gob.es/) y la [licencia de datos](https://nap.transportes.gob.es/licencia-datos).

## Desarrollo local

\`\`\`bash
cd worker
npm install
npm run dev
\`\`\`

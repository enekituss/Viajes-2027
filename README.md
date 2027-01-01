# Viajes · 2027

Panel personal para registrar viajes en transporte público, consultar estadísticas y completar recorridos de ALSA con sus horarios GTFS.

## Estructura

- `index.html`: aplicación web responsive.
- `worker/src/index.js`: proxy temporal para obtener el feed GTFS de ALSA.
- `worker/wrangler.toml`: configuración de despliegue.
- `worker/package.json`: comandos y dependencia de Wrangler.

La hoja utiliza la pestaña **Línea Regular** y conserva sus nueve columnas originales (A:I). El itinerario de paradas recuperado del GTFS se añade al campo **Notas**.

## 1. Google Sheets: inicio de sesión directo

La conexión con Google funciona directamente desde el navegador mediante Google Identity Services y la misma autorización OAuth que utilizaba la versión anterior.

1. Abre la web publicada.
2. Pulsa **Conectar Google**.
3. Inicia sesión con la cuenta que tiene permisos de edición en la hoja.
4. La aplicación lee la pestaña `Línea Regular`. Cada alta, edición o eliminación se escribe directamente en Google Sheets.

No se necesita Cloudflare ni una cuenta de servicio de Google para leer o guardar viajes. La hoja permanece privada. Al abrir una nueva sesión del navegador, puede ser necesario volver a iniciar sesión con Google.

## 2. Consulta de servicios y paradas ALSA

La web consulta el feed GTFS de ALSA publicado desde el [Punto de Acceso Nacional](https://nap.transportes.gob.es/ConjuntoDato/Detail/932), cuya ficha se localiza en [Mobility Database](https://mobilitydatabase.org/feeds/gtfs/mdb-2825).

El feed se obtiene **cuando el usuario pulsa Buscar servicio y paradas ALSA**. El proceso es:

1. El Worker consulta la ficha de ALSA y obtiene la URL del ZIP vigente.
2. El ZIP se transmite al navegador y se procesa en memoria con JSZip.
3. La aplicación consulta paradas, viajes, calendario y horarios para la fecha seleccionada.
4. Muestra los servicios que pasan por origen y destino en ese orden, próximos a la hora indicada.
5. Al seleccionar un servicio, añade línea, horarios y todas las paradas del tramo a las notas del viaje.

**No se guarda el ZIP en disco, en Google Sheets ni en una base de datos.** El Worker responde con `Cache-Control: no-store`; el navegador conserva los datos ya procesados solo en memoria durante esa sesión de la página, para no repetir la descarga si se hacen varias búsquedas. Al recargar o cerrar la página, esa copia temporal desaparece.

El buscador admite una diferencia máxima de tres horas entre la hora indicada y la salida programada. El GTFS contiene **horarios programados**, no posiciones GPS ni confirmación de que el servicio real haya efectuado cada parada.

### Configurar el proxy GTFS en Cloudflare

Google Sheets no depende de este proxy. Cloudflare se utiliza únicamente para obtener el ZIP de Mobility Database evitando problemas CORS del navegador.

Desde la carpeta `worker`:

```bash
npm install
npx wrangler login
npx wrangler secret put APP_ACCESS_KEY
npm run deploy
```

Crea una clave larga y aleatoria para `APP_ACCESS_KEY`. No la subas a GitHub.

En Cloudflare, configura también la variable `ALLOWED_ORIGIN` con el origen exacto de la web publicada, por ejemplo:

`https://enekituss.github.io`

Al terminar el despliegue, Wrangler mostrará una URL parecida a:

`https://viajes-2027-api.TU-CUENTA.workers.dev`

En la web, abre **Ajustes → GTFS oficial de ALSA** y configura:
- URL del servidor: la URL del Worker terminada en `/api`.
- Clave de acceso: el valor de `APP_ACCESS_KEY`.

Esta configuración se guarda localmente en el navegador y solo sirve para el proxy GTFS. No interviene en la conexión con Google Sheets.

## 3. Estructura de Google Sheets

Se usa la pestaña `Línea Regular`:

| Columna | Campo |
|---|---|
| A | Número del viaje |
| B | Fecha |
| C | Operador |
| D | Origen |
| E | Destino |
| F | Vehículo |
| G | Calca / matrícula |
| H | Precio |
| I | Notas |

Los viajes se leen, añaden, editan y eliminan directamente en esa pestaña. Las empresas de ALSA se agrupan como **ALSA** en las estadísticas.

## Desarrollo local

```bash
cd worker
npm install
npm run dev
```

Para probar la web desde otro origen, ajusta `ALLOWED_ORIGIN` en `wrangler.toml` al origen exacto desde el que la abras.

## Seguridad

- No incluyas claves privadas ni contraseñas en archivos versionados.
- Mantén la hoja privada y autoriza solo la cuenta de Google que tenga que utilizar la aplicación.
- El proxy GTFS exige `X-App-Key` y limita las solicitudes del navegador al origen indicado en `ALLOWED_ORIGIN`.
- La clave del proxy se guarda localmente en el navegador; no reutilices una contraseña importante.

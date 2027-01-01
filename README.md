# Viajes · 2027

Panel personal para registrar viajes en transporte público, consultar estadísticas y completar recorridos de ALSA con sus horarios GTFS.

## Estructura

- `index.html`: aplicación web responsive.
- `worker/src/index.js`: API privada en Cloudflare Workers.
- `worker/wrangler.toml`: configuración de despliegue.
- `worker/package.json`: comandos y dependencia de Wrangler.

La hoja de cálculo sigue usando la pestaña **Línea Regular** y sus nueve columnas originales (A:I). El itinerario de paradas recuperado del GTFS se añade al campo **Notas**, sin modificar la estructura de tu hoja.

## 1. Conexión persistente con Google Sheets

La web ya no utiliza el inicio de sesión OAuth del navegador. La conexión se realiza desde Cloudflare Workers mediante una cuenta de servicio de Google. Así, Google no te pedirá autorizar la aplicación cada vez que abras la web.

### Crear una cuenta de servicio

1. Abre [Google Cloud Console](https://console.cloud.google.com/).
2. Selecciona o crea un proyecto y habilita **Google Sheets API**.
3. En **IAM y administración → Cuentas de servicio**, crea una cuenta de servicio.
4. Genera una clave JSON y descárgala.
5. Abre el JSON y localiza `client_email` y `private_key`.
6. Comparte tu hoja de cálculo con el valor de `client_email`, dándole permiso de **Editor**.

No compartas la hoja como pública. La cuenta de servicio solo necesita acceso a esa hoja.

### Desplegar la API

Instala Node.js y Wrangler. Después, desde la carpeta `worker`:

```bash
npm install
npx wrangler login
npx wrangler secret put GOOGLE_SA_EMAIL
npx wrangler secret put GOOGLE_SA_PRIVATE_KEY
npx wrangler secret put APP_ACCESS_KEY
npm run deploy
```

Al introducir los secretos:
- `GOOGLE_SA_EMAIL`: el valor `client_email` del JSON.
- `GOOGLE_SA_PRIVATE_KEY`: el valor completo de `private_key`, incluidos `BEGIN PRIVATE KEY` y `END PRIVATE KEY`.
- `APP_ACCESS_KEY`: crea una contraseña larga y aleatoria. La utilizarás una vez en los ajustes de la web.

**No subas el JSON ni la clave privada a GitHub.** Los secretos se guardan en Cloudflare. El ID de la hoja y el origen permitido ya están configurados en `wrangler.toml`.

Cuando Wrangler termine, te mostrará una URL parecida a:

`https://viajes-2027-api.TU-CUENTA.workers.dev`

### Conectar la web

1. Abre la web publicada.
2. Entra en **Ajustes**.
3. En URL del servidor, introduce la URL anterior añadiendo `/api` al final.
4. Introduce el mismo valor que has guardado como `APP_ACCESS_KEY`.
5. Pulsa **Guardar conexión**.

La URL y la clave de acceso se guardan en el almacenamiento local de ese navegador. No se guardan en el repositorio. La clave no es una credencial de Google: protege el acceso a tu API. Al borrar los datos del navegador tendrás que introducirla otra vez, pero no tendrás que volver a autorizar Google.

### Acceso provisional antes de desplegar Cloudflare

La interfaz incluye en Ajustes el botón **Conectar Google provisionalmente**. Sirve para seguir leyendo y modificando la hoja directamente desde el navegador mientras preparas el Worker. Este modo sí requiere renovar la autorización de Google al comenzar una nueva sesión. La conexión permanente y la consulta del GTFS pasan a funcionar al configurar el Worker.

## 2. Consulta de servicios y paradas ALSA

La API consulta la ficha de ALSA en [Mobility Database](https://mobilitydatabase.org/feeds/gtfs/mdb-2825), que recoge el feed oficial publicado desde el [Punto de Acceso Nacional](https://nap.transportes.gob.es/ConjuntoDato/Detail/932).

Al pulsar **Buscar servicio y paradas ALSA**, la web:

1. Descarga el GTFS más reciente disponible a través del Worker.
2. Permite seleccionar las paradas de origen y destino, fecha y hora aproximada.
3. Busca viajes programados que incluyan ambas paradas en ese orden y estén activos en la fecha elegida.
4. Muestra los servicios más próximos a la hora indicada.
5. Al seleccionar uno, rellena el operador como **ALSA** y añade a Notas la línea, los horarios y todas las paradas del tramo.

El buscador admite una diferencia máxima de tres horas entre la hora indicada y la salida programada. Puedes cambiar la hora y repetir la búsqueda.

El GTFS contiene **horarios programados**, no posiciones GPS ni confirmación de que el servicio real haya efectuado cada parada. Conviene comprobar que el servicio seleccionado coincide con el viaje realizado. La primera descarga y lectura del ZIP puede tardar algo más porque el feed comprimido se procesa en el navegador.

El Worker mantiene la descarga en caché durante seis horas. Al caducar, consulta la ficha de Mobility Database y obtiene el archivo más reciente.

## 3. Datos de Google Sheets

Se usa la pestaña `Línea Regular` y el esquema original:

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
- Mantén la hoja privada y comparte únicamente con la cuenta de servicio.
- La API exige `X-App-Key` y limita las solicitudes del navegador al origen indicado en `ALLOWED_ORIGIN`.
- La clave de acceso de la aplicación se guarda localmente en el navegador. No reutilices una contraseña importante.

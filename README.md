# Viajes · 2027

Panel personal para registrar viajes en autobús, visualizar recorridos y consultar estadísticas detalladas.

## Aplicación

- \`index.html\`: aplicación web publicada en GitHub Pages.
- Los datos se sincronizan directamente con Google Sheets mediante Google Identity Services.

## Google Sheets

La aplicación utiliza la pestaña **Línea Regular** para los trayectos y **Abonos** para los pases. Conecta tu cuenta desde el botón **Conectar Google**. La conexión de Google se mantiene independiente de cualquier servicio externo de horarios.

Al abrir la aplicación por primera vez después de esta actualización, la pestaña **Línea Regular** reorganizará sus columnas. Calca y matrícula pasarán a estar separadas. Los identificadores de los registros antiguos se conservarán en la columna **Identificador anterior (sin clasificar)**, sin asumir si eran calcas o matrículas.

Las paradas que antes se guardaban como datos estructurados se convertirán en texto, conservando sus nombres y retirando los identificadores y horarios técnicos. Los demás datos históricos se mantienen.

## Registro manual de trayectos

- Origen, destino y paradas intermedias: se escriben a mano; las paradas intermedias van una por línea.
- Operador, número de servicio, modelo, calca y matrícula: entrada manual, sin listas de sugerencias.
- Es obligatorio introducir al menos una identificación del vehículo: calca, matrícula o ambas.
- Las horas de salida y llegada mantienen sus campos actuales. La duración se calcula automáticamente en minutos a partir de las horas previstas.
- La distancia recorrida se introduce manualmente y no se calcula desde el mapa.
- El precio del billete admite coma decimal, por ejemplo \`12,50\`; no admite puntos.

## Mapas

La aplicación puede localizar las estaciones y dibujar un recorrido orientativo para el mapa. Esa representación no modifica la distancia recorrida que se guarda en el trayecto.

## Desarrollo local

Abre \`index.html\` desde un servidor web local o utiliza la publicación de GitHub Pages. No se necesita un Worker de Cloudflare para registrar viajes ni para conectar Google Sheets.

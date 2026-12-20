# Mis viajes · 2027

Aplicación web para registrar trayectos y mantenerlos sincronizados directamente con tu hoja de cálculo de Google.

## Cómo funciona

- La web se publica como sitio estático con GitHub Pages.
- El navegador se conecta a Google Sheets mediante Google Identity Services y la API de Google Sheets.
- No hay una base de datos intermedia: altas, ediciones y eliminaciones se escriben directamente en la hoja.
- La web no guarda el token de Google en el repositorio ni en el almacenamiento local.

## Configuración inicial

### 1. Activar Google Sheets API

1. Abre [Google Cloud Console](https://console.cloud.google.com/).
2. Crea un proyecto o selecciona uno.
3. En «APIs y servicios», busca «Google Sheets API» y pulsa «Habilitar».

### 2. Crear un ID de cliente OAuth

1. En Google Cloud Console, configura Google Auth Platform / pantalla de consentimiento.
2. Para uso personal, deja la aplicación en modo de prueba y añade como usuario de prueba la cuenta de Google que tiene acceso a tu hoja.
3. En «Clientes», crea un cliente OAuth de tipo «Aplicación web».
4. En «Orígenes autorizados de JavaScript», añade exactamente:

   `https://enekituss.github.io`

5. Copia el ID de cliente que termina en `.apps.googleusercontent.com`.

No crees ni pegues un «Client Secret». Esta web utiliza el flujo de token para aplicaciones ejecutadas en el navegador; el ID de cliente no es una contraseña.

### 3. Pegar el ID de cliente en la web

1. Abre `index.html` en GitHub.
2. Pulsa el lápiz para editarlo.
3. Busca esta línea cerca del comienzo del código JavaScript:

   `const CLIENT_ID = "PEGA_AQUI_TU_CLIENT_ID.apps.googleusercontent.com";`

4. Sustituye el texto de ejemplo por el ID de cliente que has creado.
5. Guarda el cambio con «Commit changes».

El identificador de la hoja de cálculo ya está configurado en la aplicación.

### 4. Publicar con GitHub Pages

1. En el repositorio, abre **Settings → Pages**.
2. En «Build and deployment», selecciona **Deploy from a branch**.
3. Selecciona la rama `main` y la carpeta `/ (root)`.
4. Pulsa **Save**.

La dirección de la web será:

**https://enekituss.github.io/Viajes-2027/**

La primera publicación puede tardar un poco en estar disponible.

### 5. Conectar la hoja

1. Abre la web publicada.
2. Pulsa «Conectar Google».
3. Inicia sesión con la cuenta que tiene permiso para editar la hoja.
4. Acepta el permiso de lectura y escritura de Google Sheets.

## Estructura de la hoja

La aplicación utiliza la primera pestaña de la hoja de cálculo y detecta los campos por sus encabezados, independientemente del orden:

| Campo | Encabezado reconocido |
|---|---|
| Fecha | Fecha / Date |
| Operador | Operador / Operator |
| Origen | Origen / Origin |
| Destino | Destino / Destination |
| Vehículo | Vehículo / Vehicle |
| Calca o matrícula | Calca, Calca / matrícula, Matrícula, Identificador |
| Precio | Precio / Price |
| Notas | Notas / Observaciones |

Los campos obligatorios son fecha, operador, origen y destino. Si la primera pestaña está completamente vacía, la aplicación escribe automáticamente una fila con los ocho encabezados. Si ya hay datos, no cambia el orden ni elimina columnas.

## Funciones

- Registrar viajes.
- Consultar el historial.
- Buscar por operador, ciudad o vehículo.
- Filtrar por operador.
- Editar o eliminar registros.
- Consultar número de viajes, gasto acumulado y operadores.

## Privacidad y permisos

El repositorio contiene el código de la web y es público. **El contenido de la hoja no se publica en GitHub Pages.** Los datos se solicitan directamente a Google después de iniciar sesión, y Google solo permite operar con las hojas a las que esa cuenta ya tiene acceso.

No compartas la hoja como pública para hacer funcionar la aplicación. Mantén activados los permisos habituales de tu Google Drive y utiliza el inicio de sesión con la cuenta autorizada.

El permiso OAuth solicitado es `https://www.googleapis.com/auth/spreadsheets`, necesario para leer y escribir los registros. Puedes revocar el acceso desde la configuración de seguridad de tu cuenta de Google.

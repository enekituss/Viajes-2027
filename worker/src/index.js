const SHEET_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TAB_NAME = "Línea Regular";
let tokenMemo = { value: null, expiresAt: 0 };

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "false",
      "Access-Control-Allow-Headers": "Content-Type, X-App-Key",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    }
  });
}

function base64url(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function pemBytes(pem) {
  const clean = String(pem || "").replace(/\\n/g, "\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function googleAccessToken(env) {
  if (tokenMemo.value && Date.now() < tokenMemo.expiresAt - 60000) return tokenMemo.value;
  if (!env.GOOGLE_SA_EMAIL || !env.GOOGLE_SA_PRIVATE_KEY) throw new Error("Faltan los secretos GOOGLE_SA_EMAIL o GOOGLE_SA_PRIVATE_KEY en Cloudflare.");
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({
    iss: env.GOOGLE_SA_EMAIL,
    scope: SHEET_SCOPE,
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3500
  }));
  const unsigned = header + "." + payload;
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemBytes(env.GOOGLE_SA_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(unsigned));
  const assertion = unsigned + "." + base64url(signature);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error(result.error_description || result.error || "Google no ha autorizado la cuenta de servicio.");
  tokenMemo = { value: result.access_token, expiresAt: Date.now() + (Number(result.expires_in) || 3600) * 1000 };
  return tokenMemo.value;
}

async function sheetsRequest(env, path, init) {
  if (!env.GOOGLE_SHEET_ID) throw new Error("Falta GOOGLE_SHEET_ID en la configuración de Cloudflare.");
  const token = await googleAccessToken(env);
  const response = await fetch("https://sheets.googleapis.com/v4/spreadsheets/" + env.GOOGLE_SHEET_ID + path, {
    ...(init || {}),
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      ...((init && init.headers) || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error && data.error.message ? data.error.message : "Google Sheets respondió con HTTP " + response.status + ".");
  return data;
}

function sheetRange(range) {
  return encodeURIComponent("'" + TAB_NAME.replace(/'/g, "''") + "'!" + range);
}

async function getSheetMeta(env) {
  return sheetsRequest(env, "?fields=sheets.properties");
}

async function getSheetRows(env) {
  const result = await sheetsRequest(env, "/values/" + sheetRange("A:I"));
  return result.values || [];
}

function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function latestGtfsZip(request, env, ctx, origin) {
  // Try the newest Mobility Database archive first. If its download is
  // temporarily gated or its page markup changes, use Transitland's current
  // mirror of the same official Spanish NAP ALSA feed.
  const urls = [];
  try {
    const page = await fetch("https://mobilitydatabase.org/feeds/gtfs/mdb-2825", {
      headers: { "User-Agent": "Viajes-2027/1.0 (personal GTFS reader)" }
    });
    if (page.ok) {
      const html = await page.text();
      const matches = [...html.matchAll(/https:\/\/files\.mobilitydatabase\.org\/mdb-2825\/[^"'\\s<>]+?\.zip/g)];
      for (const match of matches) {
        const url = match[0].replace(/&amp;/g, "&");
        if (!urls.includes(url)) urls.push(url);
      }
    }
  } catch (error) {
    // The mirror below remains available if Mobility Database is unavailable.
  }

  urls.push("https://gtfs-source-feeds.transit.land/es-nap-1133.zip");
  let lastError = "No se ha encontrado ninguna fuente de descarga del GTFS de ALSA.";

  for (const downloadUrl of urls) {
    try {
      const zip = await fetch(downloadUrl, {
        headers: { "User-Agent": "Viajes-2027/1.0 (ALSA GTFS reader)" }
      });
      if (!zip.ok) {
        lastError = "La descarga desde " + new URL(downloadUrl).hostname + " ha fallado con HTTP " + zip.status + ".";
        continue;
      }
      const contentType = zip.headers.get("Content-Type") || "";
      if (contentType.includes("text/html")) {
        lastError = "La fuente " + new URL(downloadUrl).hostname + " ha devuelto una página HTML en lugar del ZIP GTFS.";
        continue;
      }
      return new Response(zip.body, {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Cache-Control": "no-store",
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Headers": "X-App-Key",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Expose-Headers": "X-GTFS-Source",
          "X-GTFS-Source": new URL(downloadUrl).hostname,
          "Vary": "Origin"
        }
      });
    } catch (error) {
      lastError = error && error.message ? error.message : lastError;
    }
  }
  throw new Error("No se ha podido descargar el GTFS de ALSA. " + lastError);
}

export default {
  async fetch(request, env, ctx) {
    const requestOrigin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://enekituss.github.io";
    const origin = requestOrigin === allowedOrigin ? allowedOrigin : allowedOrigin;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Headers": "Content-Type, X-App-Key",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    if (requestOrigin && requestOrigin !== allowedOrigin) return json({ error: "Origen no autorizado." }, 403, origin);
    if (!env.APP_ACCESS_KEY || !sameSecret(request.headers.get("X-App-Key") || "", env.APP_ACCESS_KEY)) {
      return json({ error: "Clave de acceso incorrecta. Revisa Ajustes." }, 401, origin);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "").replace(/^\/api(?=\/|$)/, "") || "/";

    try {
      if (request.method === "GET" && path === "/health") {
        const meta = await getSheetMeta(env);
        const sheet = (meta.sheets || []).find(s => s.properties && s.properties.title === TAB_NAME);
        if (!sheet) throw new Error('No existe la pestaña "' + TAB_NAME + '" en la hoja configurada.');
        return json({ ok: true, sheetTitle: sheet.properties.title }, 200, origin);
      }

      if (request.method === "GET" && path === "/trips") {
        const rows = await getSheetRows(env);
        return json({ rows }, 200, origin);
      }

      if (request.method === "POST" && path === "/trips") {
        const body = await request.json();
        if (!Array.isArray(body.values) || body.values.length !== 8) return json({ error: "El registro debe contener ocho campos de viaje." }, 400, origin);
        const existing = await getSheetRows(env);
        let maxNumber = 0;
        for (const row of existing.slice(1)) {
          const n = parseInt(String(row[0] || "").replace(/[^0-9]/g, ""), 10);
          if (Number.isFinite(n)) maxNumber = Math.max(maxNumber, n);
        }
        const values = [[maxNumber + 1, ...body.values]];
        const result = await sheetsRequest(env, "/values/" + sheetRange("A:I") + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS", {
          method: "POST",
          body: JSON.stringify({ values })
        });
        return json({ ok: true, updatedRange: result.updates && result.updates.updatedRange }, 201, origin);
      }

      const rowMatch = path.match(/^\/trips\/(\d+)$/);
      if (rowMatch && request.method === "PUT") {
        const row = Number(rowMatch[1]);
        if (row < 2) return json({ error: "No se puede modificar la fila de encabezados." }, 400, origin);
        const body = await request.json();
        if (!Array.isArray(body.values) || body.values.length !== 9) return json({ error: "El registro debe contener nueve columnas." }, 400, origin);
        await sheetsRequest(env, "/values/" + sheetRange("A" + row + ":I" + row) + "?valueInputOption=USER_ENTERED", {
          method: "PUT",
          body: JSON.stringify({ values: [body.values] })
        });
        return json({ ok: true }, 200, origin);
      }

      if (rowMatch && request.method === "DELETE") {
        const row = Number(rowMatch[1]);
        if (row < 2) return json({ error: "No se puede eliminar la fila de encabezados." }, 400, origin);
        const meta = await getSheetMeta(env);
        const sheet = (meta.sheets || []).find(s => s.properties && s.properties.title === TAB_NAME);
        if (!sheet) throw new Error('No existe la pestaña "' + TAB_NAME + '".');
        await sheetsRequest(env, ":batchUpdate", {
          method: "POST",
          body: JSON.stringify({
            requests: [{
              deleteDimension: {
                range: {
                  sheetId: sheet.properties.sheetId,
                  dimension: "ROWS",
                  startIndex: row - 1,
                  endIndex: row
                }
              }
            }]
          })
        });
        return json({ ok: true }, 200, origin);
      }

      if (request.method === "GET" && path === "/gtfs.zip") {
        return await latestGtfsZip(request, env, ctx, origin);
      }

      return json({ error: "Ruta no encontrada." }, 404, origin);
    } catch (error) {
      return json({ error: error && error.message ? error.message : "Error interno del servidor." }, 500, origin);
    }
  }
};
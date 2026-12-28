/* Sin conexión, cualquier página de Bisory enseña la 404 con el juego de Benny.
   Con conexión, todo se pide siempre a la red: la copia nunca tapa algo más nuevo.
   VERSION sale del contenido de LISTA. Si cambias uno de esos archivos, las pruebas te dicen la nueva. */
const VERSION = "e50c13cd49";
const MUNDOS = ["parque", "playa", "nieve", "ciudad"], CAPAS = ["montes", "lejos", "medio", "pista"], MODULOS = ["cinta", "efectos", "hojas", "juego", "marcador", "mundos", "partida", "piloto", "pintor", "reglas", "sonido"];
const LISTA = [
  "404.html", "404.css", "404.js", "base.css", "idioma.js", "icon.ico", "fonts/fonts.css", "fonts/big-shoulders-display.woff2", "fonts/geist.woff2",
  "juego/juego.css", ...MODULOS.map(m => `juego/${m}.js`), "juego/img/hoja.webp", ...MUNDOS.flatMap(m => CAPAS.map(c => `juego/img/${m}-${c}.webp`)),
];
const COPIA = "benny-" + VERSION, urlDe = ruta => new URL(ruta, self.location).href, GUARDADOS = new Set(LISTA.map(urlDe));

/* no-cache: pregunta si cambió, sin volver a bajar lo que la página ya trajo */
self.addEventListener("install", e => e.waitUntil(caches.open(COPIA).then(c => c.addAll([...GUARDADOS].map(url => new Request(url, { cache: "no-cache" })))).then(() => self.skipWaiting())));

/* solo borra copias de Benny: este origen lo comparten otras páginas */
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(c => c.startsWith("benny-") && c !== COPIA).map(c => caches.delete(c)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const { request } = e, copia = request.mode === "navigate" ? urlDe("404.html") : request.url;
  if (request.method === "GET" && GUARDADOS.has(copia)) e.respondWith(fetch(request).catch(() => caches.match(copia)));
});

/* Sin conexión, cualquier página de Bisory enseña la 404 con el juego de Benny.
   Con conexión, todo se pide siempre a la red: la copia nunca tapa algo más nuevo.
   VERSION sale del contenido de LISTA. Si cambias uno de esos archivos, las pruebas te dicen la nueva. */
const VERSION = "8f43c5b1a8";
const MUNDOS = ["parque", "playa", "nieve", "ciudad"], CAPAS = ["montes", "lejos", "medio", "pista"];
const MODULOS = [
  "cinta", "efectos", "hojas", "juego", "marcador", "mundos", "partida", "piloto", "pintor", "reglas", "sonido",
];
const LISTA = [
  "404.html", "404.css", "404.js", "base.css", "pagina.js", "icon.ico",
  "fonts/fonts.css", "fonts/big-shoulders-display.woff2", "fonts/geist.woff2",
  "juego/juego.css", ...MODULOS.map(m => `juego/${m}.js`),
  "juego/img/hoja.webp", ...MUNDOS.flatMap(m => CAPAS.map(c => `juego/img/${m}-${c}.webp`)),
];
const COPIA = "benny-" + VERSION, urlDe = ruta => new URL(ruta, self.location).href;
const GUARDADOS = new Set(LISTA.map(urlDe));

self.addEventListener("install", e => e.waitUntil((async () => {
  const copia = await caches.open(COPIA);
  // no-cache: pregunta si cambió, sin volver a bajar lo que la página ya trajo
  await copia.addAll([...GUARDADOS].map(url => new Request(url, { cache: "no-cache" })));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  // solo borra copias de Benny: este origen lo comparten otras páginas
  const viejas = (await caches.keys()).filter(c => c.startsWith("benny-") && c !== COPIA);
  await Promise.all(viejas.map(c => caches.delete(c)));
  await self.clients.claim();
})()));

/* La página guardada dice que es la copia. Si no, con Wi-Fi pero sin internet diría que el enlace no existe. */
async function sinInternet() {
  const html = await (await caches.match(urlDe("404.html"))).text();
  return new Response(html.replace("<html", "<html data-copia"),
    { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
self.addEventListener("fetch", e => {
  const { request } = e;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") e.respondWith(fetch(request).catch(sinInternet));
  else if (GUARDADOS.has(request.url)) e.respondWith(fetch(request).catch(() => caches.match(request.url)));
});

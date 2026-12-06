/* Service worker: deixa o app abrir sem internet.
   Trocou de versão? Sobe o número do CACHE para forçar atualização. */
const CACHE = "sorteio-duplas-v3";
const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ARQUIVOS.map(a => c.add(a).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function guarda(req, resp) {
  if (resp && resp.ok && req.url.startsWith(self.location.origin)) {
    const copia = resp.clone();
    caches.open(CACHE).then(c => c.put(req, copia));
  }
  return resp;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;

  // A página em si: tenta a rede primeiro, para a versão nova aparecer
  // assim que o telefone tiver internet. Sem rede, usa a cópia guardada.
  const ehPagina = req.mode === "navigate" || /\/(index\.html)?$/.test(new URL(req.url).pathname);
  if (ehPagina) {
    e.respondWith(
      fetch(req).then(r => guarda(req, r))
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then(hit => hit || caches.match("./index.html")))
    );
    return;
  }

  // Resto (ícones, manifest): cache primeiro, atualizando em segundo plano.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) {
        fetch(req).then(r => guarda(req, r)).catch(() => {});
        return hit;
      }
      return fetch(req).then(r => guarda(req, r)).catch(() => hit);
    })
  );
});

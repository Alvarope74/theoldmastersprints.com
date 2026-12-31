// TheOldMastersPrints cart and checkout. The cart lives only in this browser (localStorage);
// prices shown here are for display: the checkout Worker re-prices everything from the catalogue.
(() => {
  const API = document.querySelector('meta[name="tomp-api"]')?.content;
  if (!API) return;
  const lang = document.documentElement.lang === "en" ? "en" : "es";
  const T = {
    es: { carrito: "Carrito", vacio: "Tu carrito está vacío.", total: "Total", pagar: "Pagar", quitar: "Quitar",
      cerrar: "Cerrar", anadido: "Añadido al carrito.", ver: "Ver carrito", cargando: "Abriendo el pago seguro…",
      error: "No se ha podido iniciar el pago. Inténtalo de nuevo en unos minutos.",
      retirada: "Uno de los tamaños ya no está disponible y lo hemos quitado del carrito. Revísalo y vuelve a pagar.",
      agotado: "Este tamaño ya no está disponible. Recarga la página para ver los actuales.",
      envio: "Envío gratis a la UE · IVA incluido", envioUS: "Envío gratis a EE. UU.", envioAmbos: "Envío gratis a la UE y EE. UU.",
      mezcla: "Tu carrito ya tiene productos para otro destino (UE o EE. UU.). Un pedido solo puede ir a uno: paga o vacía el carrito primero.",
      tipo: { poster: "Lámina", framed: "Enmarcada", canvas: "Lienzo", poster_us: "Lámina (EE. UU.)", framed_us: "Enmarcada (EE. UU.)" }, menos: "Uno menos", mas: "Uno más" },
    en: { carrito: "Cart", vacio: "Your cart is empty.", total: "Total", pagar: "Checkout", quitar: "Remove",
      cerrar: "Close", anadido: "Added to cart.", ver: "View cart", cargando: "Opening secure checkout…",
      error: "Checkout could not be started. Please try again in a few minutes.",
      retirada: "One of the sizes is no longer available and was removed from your cart. Please check it and try again.",
      agotado: "This size is no longer available. Reload the page to see the current ones.",
      envio: "Free EU shipping · VAT included", envioUS: "Free US shipping", envioAmbos: "Free shipping to the EU and the US",
      mezcla: "Your cart already has items for another destination (EU or US). One order can only go to one: check out or empty the cart first.",
      tipo: { poster: "Print", framed: "Framed", canvas: "Canvas", poster_us: "Print (US)", framed_us: "Framed (US)" }, menos: "One fewer", mas: "One more" },
  }[lang];
  const CLAVE = "tomp-carrito";
  const fmt = new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-IE", { style: "currency", currency: "EUR" });
  const euros = (c) => fmt.format(c / 100);
  const leer = () => {
    try { const c = JSON.parse(localStorage.getItem(CLAVE) || "[]"); return Array.isArray(c) ? c : []; } catch { return []; }
  };
  const guardar = (c) => { localStorage.setItem(CLAVE, JSON.stringify(c.slice(0, 20))); contador(); };
  const igual = (a, b) => a.obra === b.obra && a.tipo === b.tipo && a.v === b.v;
  // Delivery zone of each type (same rule as the checkout Worker): EU prints/framed, US-made prints/framed, canvas both.
  const ZONA = { poster: "ue", framed: "ue", poster_us: "us", framed_us: "us", canvas: "ambas" };
  const zonaCarrito = (c) => c.some((l) => ZONA[l.tipo] === "us") ? "us" : c.some((l) => ZONA[l.tipo] === "ue") ? "ue" : "ambas";
  const choca = (c, l) => { const z = zonaCarrito(c), y = ZONA[l.tipo]; return z !== "ambas" && y !== "ambas" && z !== y; };
  const DESTINO = "tomp-destino";
  const enEEUU = () => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      return /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Yakutat|Adak|Metlakatla|Menominee|Indiana\/|Kentucky\/|North_Dakota\/)|^Pacific\/Honolulu$/.test(tz);
    } catch { return false; }
  };

  if (document.querySelector("[data-vaciar-carrito]")) localStorage.removeItem(CLAVE);

  // ---- cookieless statistics: one beacon per page view and per shop action (see the privacy notice)
  const obraPagina = document.querySelector("form.compra")?.dataset.obra;
  const qs = new URLSearchParams(location.search);
  // srsltid: Merchant Center auto-tagging, added only to clicks from Google's product listings (Shopping, Images, Search)
  // gclid/gbraid/wbraid: Google Ads auto-tagging; utm_medium cpc/demandgen: our own ad links. Only the label is kept, never the id.
  const deAnuncio = ["gclid", "gbraid", "wbraid"].some((k) => qs.has(k)) ||
    (qs.get("utm_source") === "google" && /^(cpc|demandgen|paid)$/.test(qs.get("utm_medium") || ""));
  const utm = deAnuncio ? "google_ads" : qs.get("utm_source") || (qs.has("srsltid") ? "google_shopping" : "");
  const yo = new URLSearchParams(location.search).get("yo");   // owner: ?yo=1 stops counting this browser, ?yo=0 resumes
  if (yo === "1") localStorage.setItem("tomp_yo", "1");
  if (yo === "0") localStorage.removeItem("tomp_yo");
  function baliza(t, o = obraPagina) {
    if (localStorage.getItem("tomp_yo")) return;
    try {
      const datos = JSON.stringify({ t, r: location.pathname, o, l: lang, ref: t === "vista" ? document.referrer : "", u: utm });
      navigator.sendBeacon?.(`${API}/e`, new Blob([datos], { type: "text/plain" }));
    } catch { /* statistics never get in the way */ }
  }
  baliza("vista");
  // "stays": 15 s with the page visible, or half the page scrolled; sent once per page view
  let leido = false, visible = 0, ultimo = document.visibilityState === "visible" ? Date.now() : 0;
  const marcarLeido = () => { if (!leido) { leido = true; baliza("lee"); } };
  const reloj = setInterval(() => {
    if (leido) return clearInterval(reloj);
    if (document.visibilityState === "visible") { const ahora = Date.now(); if (ultimo) visible += ahora - ultimo; ultimo = ahora; } else ultimo = 0;
    if (visible >= 15000) marcarLeido();
  }, 1000);
  addEventListener("scroll", () => {
    const alto = document.documentElement.scrollHeight - innerHeight;
    if (alto > 0 && scrollY / alto >= 0.5) marcarLeido();
  }, { passive: true });

  // ---- mobile shortcut to the buy box: the bottom bar hides while the box itself is on screen
  const barra = document.querySelector("[data-barra-compra]");
  const cajaCompra = document.querySelector("#comprar .caja");
  if (barra && cajaCompra && "IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => barra.classList.toggle("oculta", en.isIntersecting), { threshold: 0.15 }).observe(cajaCompra);
  }
  for (const a of document.querySelectorAll("[data-ir-compra]")) a.addEventListener("click", () => baliza("ir_compra"));

  // ---- favourites (this browser only)
  const FAV = "tomp-favoritos";
  const favoritos = () => { try { const f = JSON.parse(localStorage.getItem(FAV) || "[]"); return Array.isArray(f) ? f : []; } catch { return []; } };
  const guardarFav = (f) => { localStorage.setItem(FAV, JSON.stringify(f.slice(0, 200))); contadorFav(); };

  async function pagar(lineas, boton, msg) {
    boton.disabled = true;
    msg.textContent = T.cargando;
    try {
      const r = await fetch(`${API}/checkout`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, volver: location.pathname, lineas: lineas.map(({ obra, tipo, v, n }) => ({ obra, tipo, v, n })) }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.url) { location.href = d.url; return; }
      boton.disabled = false;
      return { status: r.status, linea: d.linea };
    } catch {
      boton.disabled = false;
      msg.textContent = T.error;
      return { status: 0 };
    }
  }

  // ---- buy box on artwork pages
  for (const caja of document.querySelectorAll("form.compra")) {
    const sel = caja.querySelector("select");
    const precio = caja.querySelector("[data-precio-ver]");
    const msg = caja.querySelector("[data-msg]");
    const linea = () => {
      const op = sel.selectedOptions[0];
      const [tipo, v] = op.value.split(":");
      return { obra: caja.dataset.obra, tipo, v: Number(v), n: 1, precio: Number(op.dataset.precio), t: op.dataset.t,
        nombre: caja.dataset.nombre, url: location.pathname, img: caja.dataset.img };
    };
    sel.addEventListener("change", () => { precio.textContent = euros(linea().precio); msg.textContent = ""; });
    // ---- delivery zone (only on works that also have US-made prints): shows that zone's formats and note
    const radios = [...caja.querySelectorAll('fieldset.destino input[type="radio"]')];
    const grupos = [...sel.querySelectorAll("optgroup")];   // removed and re-added: iOS Safari ignores hidden optgroups
    const zonar = (z) => {
      const antes = sel.value;
      sel.replaceChildren(...grupos.filter((g) => !g.dataset.zona || g.dataset.zona === "ambas" || g.dataset.zona === z));
      for (const g of grupos) { g.hidden = false; g.disabled = false; }
      if ([...sel.options].some((o) => o.value === antes)) sel.value = antes; else sel.selectedIndex = 0;
      for (const n of caja.querySelectorAll("[data-nota-zona]")) n.hidden = n.dataset.notaZona !== z;
      for (const r of radios) r.checked = r.value === z;
      precio.textContent = euros(linea().precio);
      msg.textContent = "";
    };
    const pre = new URLSearchParams(location.search).get("v");   // ?v=canvas:95213 from product feeds and ads
    const opPre = pre && grupos.flatMap((g) => [...g.children]).find((o) => o.value === pre);
    if (radios.length) {
      const zPre = opPre?.parentElement?.dataset.zona;
      zonar(zPre && zPre !== "ambas" ? zPre : localStorage.getItem(DESTINO) || (enEEUU() ? "us" : "ue"));
      for (const r of radios) r.addEventListener("change", () => { localStorage.setItem(DESTINO, r.value); zonar(r.value); baliza("destino_" + r.value); });
    }
    if (opPre) { sel.value = pre; precio.textContent = euros(linea().precio); }
    caja.addEventListener("submit", (ev) => ev.preventDefault());
    caja.querySelector('[data-accion="carrito"]').addEventListener("click", () => {
      const l = linea();
      const c = leer();
      if (choca(c, l)) { msg.textContent = T.mezcla; return; }
      const x = c.find((y) => igual(y, l));
      if (x) x.n = Math.min(10, x.n + 1); else c.push(l);
      guardar(c);
      baliza("carrito");
      msg.innerHTML = "";
      msg.append(T.anadido + " ");
      const a = document.createElement("a");
      a.href = "#"; a.textContent = T.ver;
      a.addEventListener("click", (e) => { e.preventDefault(); abrir(); });
      msg.append(a);
    });
    caja.querySelector('[data-accion="comprar"]').addEventListener("click", async (ev) => {
      baliza("comprar");
      const r = await pagar([linea()], ev.currentTarget, msg);
      if (r) msg.textContent = r.status === 409 ? T.agotado : T.error;
    });
  }

  for (const caja of document.querySelectorAll("form.compra")) {
    const b = caja.querySelector('[data-accion="fav"]');
    if (!b) continue;
    const pintarFav = () => {
      const si = favoritos().some((x) => x.obra === caja.dataset.obra);
      b.setAttribute("aria-pressed", String(si));
      b.textContent = `${si ? "♥" : "♡"} ${si ? b.dataset.si : b.dataset.no}`;
    };
    b.addEventListener("click", () => {
      const f = favoritos();
      const i = f.findIndex((x) => x.obra === caja.dataset.obra);
      if (i >= 0) { f.splice(i, 1); baliza("fav_quitar"); }
      else { f.unshift({ obra: caja.dataset.obra, nombre: caja.dataset.nombre, url: location.pathname, img: caja.dataset.img }); baliza("fav"); }
      guardarFav(f);
      pintarFav();
    });
    pintarFav();
  }

  // favourites page
  const rejillaFav = document.querySelector("[data-favoritos]");
  function pintarFavoritos() {
    if (!rejillaFav) return;
    const f = favoritos();
    rejillaFav.replaceChildren();
    if (!f.length) { const p = document.createElement("p"); p.textContent = rejillaFav.dataset.vacio; rejillaFav.append(p); return; }
    for (const x of f) {
      const caja = document.createElement("div"); caja.className = "tarjeta-fav";
      const a = document.createElement("a"); a.className = "tarjeta"; a.href = x.url;
      const img = document.createElement("img"); img.src = x.img; img.alt = ""; img.width = 600; img.height = 750; img.loading = "lazy";
      const s = document.createElement("span"); s.textContent = x.nombre;
      a.append(img, s);
      const q = boton(rejillaFav.dataset.quitar, null, () => { guardarFav(favoritos().filter((y) => y.obra !== x.obra)); baliza("fav_quitar", x.obra); pintarFavoritos(); });
      caja.append(a, q);
      rejillaFav.append(caja);
    }
  }

  // ---- cart link in the header and cart dialog
  const nav = document.querySelector("header.sitio nav");
  const enlace = document.createElement("a");
  enlace.href = "#carrito";
  enlace.className = "carrito-enlace";
  enlace.addEventListener("click", (e) => { e.preventDefault(); abrir(); });
  nav?.insertBefore(enlace, nav.querySelector(".idioma"));
  const enlaceFav = document.createElement("a");
  enlaceFav.className = "fav-enlace";
  enlaceFav.href = lang === "es" ? "/es/favoritos/" : "/en/favourites/";
  nav?.insertBefore(enlaceFav, enlace);
  function contadorFav() {
    const n = favoritos().length;
    enlaceFav.textContent = n ? `♥ ${n}` : "♡";
    enlaceFav.setAttribute("aria-label", `${lang === "es" ? "Favoritos" : "Favourites"}${n ? ` (${n})` : ""}`);
  }
  function contador() {
    const n = leer().reduce((s, l) => s + l.n, 0);
    enlace.textContent = n ? `${T.carrito} (${n})` : T.carrito;
  }
  contador();
  contadorFav();
  pintarFavoritos();
  window.addEventListener("storage", (e) => { if (e.key === CLAVE) contador(); if (e.key === FAV) { contadorFav(); pintarFavoritos(); } });

  const dlg = document.createElement("dialog");
  dlg.className = "carrito";
  dlg.setAttribute("aria-labelledby", "carrito-titulo");
  document.body.append(dlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  function boton(texto, etiqueta, fn, clase = "") {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = texto; b.className = clase;
    if (etiqueta) b.setAttribute("aria-label", etiqueta);
    b.addEventListener("click", fn);
    return b;
  }

  function pintar(aviso = "") {
    const c = leer();
    dlg.replaceChildren();
    const cab = document.createElement("div");
    cab.className = "cab";
    const h = document.createElement("h2");
    h.id = "carrito-titulo"; h.textContent = T.carrito;
    cab.append(h, boton("×", T.cerrar, () => dlg.close(), "cerrar"));
    dlg.append(cab);
    const msg = document.createElement("p");
    msg.className = "nota"; msg.setAttribute("role", "status"); msg.textContent = aviso;
    if (!c.length) {
      const p = document.createElement("p"); p.textContent = T.vacio;
      dlg.append(p, msg);
      return;
    }
    const ul = document.createElement("ul");
    c.forEach((l, i) => {
      const li = document.createElement("li");
      const img = document.createElement("img");
      img.src = l.img || "/logo.png"; img.alt = ""; img.width = 56; img.height = 70;
      const txt = document.createElement("div");
      const a = document.createElement("a"); a.href = l.url; a.textContent = l.nombre;
      const det = document.createElement("small"); det.textContent = `${T.tipo[l.tipo]} · ${l.t}`;
      const cant = document.createElement("div"); cant.className = "cant";
      const n = document.createElement("span"); n.textContent = l.n;
      const cambiar = (d) => { const cc = leer(); cc[i].n = Math.max(1, Math.min(10, cc[i].n + d)); guardar(cc); pintar(); };
      cant.append(boton("−", T.menos, () => cambiar(-1)), n, boton("+", T.mas, () => cambiar(1)),
        boton(T.quitar, null, () => { const cc = leer(); cc.splice(i, 1); guardar(cc); pintar(); }, "quitar"));
      txt.append(a, det, cant);
      const pr = document.createElement("strong"); pr.textContent = euros(l.precio * l.n);
      li.append(img, txt, pr);
      ul.append(li);
    });
    const total = document.createElement("p");
    total.className = "total";
    total.innerHTML = `<span>${T.total}</span><strong>${euros(c.reduce((s, l) => s + l.precio * l.n, 0))}</strong>`;
    const envio = document.createElement("p"); envio.className = "nota";
    envio.textContent = { ue: T.envio, us: T.envioUS, ambas: T.envioAmbos }[zonaCarrito(c)];
    const pag = boton(T.pagar, null, async () => {
      baliza("pagar", null);
      const r = await pagar(leer(), pag, msg);
      if (!r) return;
      if ((r.status === 409 || r.status === 400) && Number.isInteger(r.linea)) {
        const cc = leer(); cc.splice(r.linea, 1); guardar(cc); pintar(T.retirada);
      } else msg.textContent = T.error;
    }, "btn");
    dlg.append(ul, total, envio, pag, msg);
  }

  function abrir() { pintar(); dlg.showModal(); }
  if (location.hash === "#carrito") abrir();

  // «Pide tu versión» and newsletter forms -> Worker /version and /novedades
  const F = {
    es: { version: "Recibido. Te escribiremos con la vista previa en unos días.", novedades: "¡Listo! Te avisaremos de las novedades.",
      limite: "Has enviado varias peticiones hoy; inténtalo mañana.", fallo: "No se ha podido enviar. Inténtalo de nuevo.", enviando: "Enviando…" },
    en: { version: "Received. We will email you the preview within a few days.", novedades: "Done! We will keep you posted.",
      limite: "You have sent several requests today; please try again tomorrow.", fallo: "It could not be sent. Please try again.", enviando: "Sending…" },
  }[lang];
  for (const form of document.querySelectorAll("form.version, form.novedades")) {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const esVersion = form.classList.contains("version");
      const msg = form.querySelector("[data-msg]");
      const btn = form.querySelector('button[type="submit"]');
      const val = (n) => form.elements[n]?.value ?? "";
      const marcado = (n) => !!form.elements[n]?.checked;
      const cuerpo = { lang, email: val("email"), privacidad: marcado("privacidad"), web: val("web"), origen: location.pathname,
        consentimiento: (form.querySelector("[data-consentimiento]")?.textContent ?? "").trim().slice(0, 300) };
      if (esVersion) Object.assign(cuerpo, { obra: form.dataset.obra, texto: val("texto"), publica: marcado("publica"), novedades: marcado("novedades") });
      btn.disabled = true; msg.textContent = F.enviando;
      try {
        const r = await fetch(`${API}/${esVersion ? "version" : "novedades"}`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
        if (r.ok) {
          // owner notice: the Worker emails it over SMTP when configured (d.avisado); otherwise Web3Forms from the browser
          const aviso = document.querySelector('meta[name="tomp-aviso"]')?.content;
          if (esVersion && aviso) {
            const d = await r.clone().json().catch(() => ({}));
            if (!d.avisado) fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
              body: JSON.stringify({ access_key: aviso, subject: `Nueva petición de versión: ${document.title.split(" | ")[0].slice(0, 80)}`,
                from_name: "TheOldMastersPrints web", replyto: cuerpo.email, email: cuerpo.email, obra: cuerpo.obra, peticion: cuerpo.texto,
                publica: cuerpo.publica ? "sí (sin suplemento)" : "no, privada (+15 €)", novedades: cuerpo.novedades ? "sí" : "no",
                id: d.id || "", pagina: location.href, siguiente_paso: `python tienda/versiones.py preparar ${d.id || "<id>"}` }) }).catch(() => {});
          }
          if (esVersion) baliza("pide_version", cuerpo.obra);
          msg.textContent = esVersion ? F.version : F.novedades; form.reset();
        }
        else msg.textContent = r.status === 429 ? F.limite : F.fallo;
      } catch { msg.textContent = F.fallo; }
      btn.disabled = false;
    });
  }

  // Review form (/es/opinar/?t=…, /en/review/?t=…): one-time link from the review-request email
  const caja = document.querySelector("[data-opinar]");
  if (caja && API) {
    const O = {
      es: { cargando: "Cargando tu pedido…", enlace: "Este enlace no es válido. Comprueba que lo has copiado entero del correo.",
        usado: "Ya hemos recibido tu opinión con este enlace. ¡Gracias!", puntua: "Puntúa esta obra", estrella: (n) => `${n} ${n === 1 ? "estrella" : "estrellas"}`,
        comentario: "Comentario (opcional)", firma: "Nombre con el que firmas", enviar: "Enviar opinión", falta: "Puntúa cada obra con al menos una estrella.",
        gracias: "¡Gracias! Tu opinión se publicará en la web en unos días.", fallo: "No se ha podido enviar. Inténtalo de nuevo.", enviando: "Enviando…" },
      en: { cargando: "Loading your order…", enlace: "This link is not valid. Check you copied all of it from the email.",
        usado: "We have already received your review with this link. Thank you!", puntua: "Rate this painting", estrella: (n) => `${n} ${n === 1 ? "star" : "stars"}`,
        comentario: "Comment (optional)", firma: "Name to sign with", enviar: "Send review", falta: "Please rate each painting with at least one star.",
        gracias: "Thank you! Your review will appear on the website in a few days.", fallo: "It could not be sent. Please try again.", enviando: "Sending…" },
    }[lang];
    const t = new URLSearchParams(location.search).get("t") || "";
    const aviso = (txt) => { caja.innerHTML = ""; const p = document.createElement("p"); p.className = "lead"; p.textContent = txt; caja.append(p); };
    const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
    aviso(O.cargando);
    fetch(`${API}/opinion?t=${encodeURIComponent(t)}`).then(async (r) => {
      if (r.status === 410) return aviso(O.usado);
      if (!r.ok) return aviso(O.enlace);
      const d = await r.json();
      const form = el("form", { className: "opinar" });
      d.obras.forEach((o, i) => {
        const estrellas = el("div", { className: "estrellas", role: "radiogroup" });
        estrellas.setAttribute("aria-label", O.puntua);
        for (let n = 5; n >= 1; n--) {   // reversed for the CSS hover trick; flex-direction:row-reverse shows 1..5
          const id = `o${i}-${n}`;
          estrellas.append(el("input", { type: "radio", name: `p${i}`, value: String(n), id }),
            el("label", { htmlFor: id, title: O.estrella(n), textContent: "★" }));
          estrellas.lastChild.setAttribute("aria-label", O.estrella(n));
        }
        form.append(el("fieldset", { className: "puntua" }, el("legend", { textContent: o.nombre }), estrellas,
          el("label", { htmlFor: `c${i}`, className: "oculto", textContent: O.comentario }),
          el("textarea", { id: `c${i}`, name: `c${i}`, maxLength: 1500, placeholder: O.comentario })));
      });
      const firma = el("input", { type: "text", id: "op-firma", name: "firma", maxLength: 60, value: d.firma || "", autocomplete: "name" });
      const msg = el("p", { className: "nota", role: "status" });
      msg.setAttribute("aria-live", "polite");
      const btn = el("button", { type: "submit", className: "btn", textContent: O.enviar });
      form.append(el("label", { htmlFor: "op-firma", textContent: O.firma }), firma, el("p", {}, btn), msg);
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const valoraciones = d.obras.map((o, i) => ({ obra: o.obra, puntuacion: Number(form.elements[`p${i}`].value || 0), texto: form.elements[`c${i}`].value }));
        if (valoraciones.some((v) => !v.puntuacion)) { msg.textContent = O.falta; return; }
        btn.disabled = true; msg.textContent = O.enviando;
        try {
          const r = await fetch(`${API}/opinion`, { method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ t, firma: firma.value, valoraciones }) });
          if (r.ok) return aviso(O.gracias);
          if (r.status === 410) return aviso(O.usado);
          msg.textContent = O.fallo;
        } catch { msg.textContent = O.fallo; }
        btn.disabled = false;
      });
      caja.innerHTML = ""; caja.append(form);
    }).catch(() => aviso(O.fallo));
  }

  // Google Customer Reviews opt-in on the thank-you page (only when web/google_reviews.txt holds a Merchant Center id)
  const gcr = document.querySelector('meta[name="tomp-gcr"]')?.content;
  const sesion = new URLSearchParams(location.search).get("s");
  if (gcr && sesion && API) {
    fetch(`${API}/pedido-info?s=${encodeURIComponent(sesion)}`).then((r) => r.ok ? r.json() : null).then((d) => {
      if (!d || !d.email) return;
      window.renderOptIn = () => window.gapi.load("surveyoptin", () => window.gapi.surveyoptin.render({
        merchant_id: Number(gcr), order_id: d.pedido, email: d.email, delivery_country: d.pais,
        estimated_delivery_date: d.entrega, opt_in_style: "CENTER_DIALOG" }));
      window.___gcfg = { lang };
      const sc = document.createElement("script");
      sc.src = "https://apis.google.com/js/platform.js?onload=renderOptIn"; sc.async = true; sc.defer = true;
      document.head.append(sc);
    }).catch(() => {});
  }
})();

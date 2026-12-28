// Demo en bucle de una opción que se mueve (design-selector). Lo copia `nueva` a <base>/demo.js y `armar` lo carga solo en
// las opciones que llaman a L.demo(...). No se edita acá (se pisa en cada `nueva`).
//
// Hovers y estados, sin cursor dibujado: prender(destino), pausa, apagar(). El cursor es solo para arrastrar.
//
//   demo(async ({ cursor, ir, pausa, apretar, soltar, clic, tecla, escribir, prender, apagar }) => {
//     cursor(".tarjeta");                       // pone el cursor ahí (aparece)
//     await ir(".tarjeta", 500);                // lo lleva en 500 ms (curva suave), con pointermove reales en el camino
//     await apretar(); await ir(".columna-2", 900); await soltar();   // arrastrar
//   }, { espera: 1500, entre: 900, reiniciar: () => { … } });
//
// Manda eventos REALES (PointerEvent y MouseEvent con clientX/clientY, al elemento que está bajo el punto, con burbujeo):
// el código de la opción no sabe si lo mueve un cursor dibujado o la mano del usuario. Todo va en coordenadas de la
// pantalla (getBoundingClientRect, elementFromPoint), así que anda igual si la opción se muestra achicada con
// transform o zoom. Reglas de la demo:
//  - Arranca sola ~1,5 s después de cargar (antes queda el cuadro quieto: es lo que captura `foto`).
//  - Se frena para siempre en el primer pointerdown, toque o tecla DEL USUARIO (eventos de verdad, isTrusted): corta lo
//    que estaba pasando (si tenía algo apretado manda pointercancel), saca el cursor y deja la opción como está (solo un
//    arrastre a medio hacer llama a `reiniciar`). Mientras se escribe en la página de afuera, la demo espera.
//  - Con prefers-reduced-motion no arranca sola: un botón «Ver» la corre una vez.
//  - Con ?quieto=1 en la dirección (lo usa `foto` al comparar) no arranca.
//  - document.documentElement.dataset.demo dice cómo está: quieta | esperando | corriendo | parada | manual | error.
//  - :hover del CSS no se puede disparar con eventos: los elementos bajo el cursor llevan data-demo-hover, y el CSS
//    de la opción lo suma («.boton:hover, .boton[data-demo-hover] { … }»).
//  - No anda con el arrastre nativo de HTML5 (draggable, dragstart): no se puede disparar. Mejor, y es lo que se
//    propone en las láminas: pointer events.
//  - setPointerCapture anda (se simula para el puntero de la demo).
(() => {
  if (window.__demoCargada) return;
  window.__demoCargada = true;

  const RAIZ = document.documentElement;
  const ID = 4242; // pointerId del puntero de la demo
  const PARADO = new Error("demo parada");
  const en = (RAIZ.lang || "es").toLowerCase().startsWith("en");

  let corriendo = false, parado = false, pos = { x: 0, y: 0 }, apretado = null, ultimo = null, teclas = new Set();
  let capturado = null, cursorEl = null, pendientes = new Set();
  const estado = (e) => { RAIZ.dataset.demo = e; };

  // ---- setPointerCapture para el puntero de la demo (el navegador no lo conoce) ----
  const proto = Element.prototype, sp = proto.setPointerCapture, rp = proto.releasePointerCapture, hp = proto.hasPointerCapture;
  proto.setPointerCapture = function (id) { if (id === ID) { capturado = this; return; } return sp.call(this, id); };
  proto.releasePointerCapture = function (id) { if (id === ID) { if (capturado === this) capturado = null; return; } return rp.call(this, id); };
  proto.hasPointerCapture = function (id) { return id === ID ? capturado === this : hp.call(this, id); };

  // ---- Cursor dibujado ----
  const ponerCursor = () => {
    if (cursorEl) return cursorEl;
    cursorEl = document.createElement("div");
    cursorEl.setAttribute("aria-hidden", "true");
    cursorEl.setAttribute("data-demo-ui", "");
    cursorEl.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform-origin:0 0;transition:transform .1s ease-out;filter:drop-shadow(0 1px 1px rgba(0,0,0,.3));will-change:transform";
    cursorEl.innerHTML = '<svg viewBox="0 0 16 22" width="16" height="22" style="display:block"><path d="M1 1v17l4.5-4.2 3 6.7 3-1.4-3-6.6H15z" fill="#111" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    RAIZ.append(cursorEl);
    return cursorEl;
  };
  const dibujar = () => { if (cursorEl) cursorEl.style.transform = `translate(${pos.x}px,${pos.y}px)${apretado ? " scale(.85)" : ""}`; };

  // ---- Destinos: un selector, un elemento, {x, y} en pantalla, { en, x, y, dx, dy } (fracción del elemento + píxeles de la opción) o una función que devuelve alguno ----
  const punto = (d) => {
    if (typeof d === "function") d = d();
    if (d && typeof d === "object" && !(d instanceof Element) && d.en !== undefined) {
      const el = elemento(d.en), r = el.getBoundingClientRect(), k = el.offsetWidth ? r.width / el.offsetWidth : 1;
      return { x: r.left + r.width * (d.x ?? 0.5) + (d.dx || 0) * k, y: r.top + r.height * (d.y ?? 0.5) + (d.dy || 0) * k };
    }
    if (d && typeof d === "object" && "x" in d && !(d instanceof Element)) return { x: d.x, y: d.y };
    const r = elemento(d).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const elemento = (d) => {
    if (d instanceof Element) return d;
    const el = typeof d === "string" ? document.querySelector(d) : null;
    if (!el) throw new Error(`demo: no encuentro ${typeof d === "string" ? `«${d}»` : "el destino"} en la página`);
    return el;
  };

  // Quien mira está en un campo de la página que contiene la opción (la nota de la lámina).
  const escribenAfuera = () => {
    try { return window.parent !== window && !!window.parent.document.activeElement?.matches("textarea,select,input:not([type=checkbox]):not([type=radio]),[contenteditable]"); }
    catch { return false; } // otro origen
  };

  // ---- Esperas que se cortan al frenar ----
  const esperar = (ms) => new Promise((ok, no) => {
    if (parado) return no(PARADO);
    let t;
    // Si están escribiendo en la página de afuera, espera a que terminen: un focus() acá adentro les saca el cursor.
    const seguir = () => { if (escribenAfuera()) return void (t = setTimeout(seguir, 250)); pendientes.delete(cortar); ok(); };
    t = setTimeout(seguir, ms);
    const cortar = () => { clearTimeout(t); no(PARADO); };
    pendientes.add(cortar);
  });

  // ---- Eventos ----
  const init = (extra = {}) => ({ bubbles: true, cancelable: true, composed: true, view: window, clientX: pos.x, clientY: pos.y, screenX: pos.x + (screenX || 0), screenY: pos.y + (screenY || 0), button: 0, buttons: apretado ? 1 : 0, ...extra });
  const mandar = (tipo, el, extra = {}) => {
    const esPuntero = tipo.startsWith("pointer");
    const base = init(extra);
    const ev = esPuntero
      ? new PointerEvent(tipo, { pointerId: ID, pointerType: "mouse", isPrimary: true, width: 1, height: 1, pressure: base.buttons ? 0.5 : 0, ...base })
      : new MouseEvent(tipo, base);
    el.dispatchEvent(ev);
    return ev;
  };
  const bajo = () => document.elementFromPoint(pos.x, pos.y);
  const cadena = (el) => { const c = []; for (let e = el; e; e = e.parentElement) c.push(e); return c; };
  // Entrar y salir de lo que está bajo el cursor (over/out/enter/leave) y el atributo que reemplaza a :hover.
  const hover = (el) => {
    if (el === ultimo) return;
    const viejo = cadena(ultimo), nuevo = cadena(el);
    if (ultimo) mandar("pointerout", ultimo, { relatedTarget: el }), mandar("mouseout", ultimo, { relatedTarget: el });
    for (const e of viejo) if (!nuevo.includes(e)) { e.removeAttribute("data-demo-hover"); mandar("pointerleave", e, { bubbles: false, cancelable: false, relatedTarget: el }); mandar("mouseleave", e, { bubbles: false, cancelable: false, relatedTarget: el }); }
    if (el) mandar("pointerover", el, { relatedTarget: ultimo }), mandar("mouseover", el, { relatedTarget: ultimo });
    for (const e of [...nuevo].reverse()) if (!viejo.includes(e)) { e.setAttribute("data-demo-hover", ""); mandar("pointerenter", e, { bubbles: false, cancelable: false, relatedTarget: ultimo }); mandar("mouseenter", e, { bubbles: false, cancelable: false, relatedTarget: ultimo }); }
    ultimo = el;
  };
  const mover = () => {
    dibujar();
    const el = bajo();
    hover(el);
    const dest = capturado && capturado.isConnected ? capturado : el;
    if (dest) { mandar("pointermove", dest); mandar("mousemove", dest); }
  };

  // ---- La API de cada demo ----
  const api = {
    // Pone el cursor en un punto (aparece ahí, sin recorrido).
    cursor: (d) => { ponerCursor(); pos = punto(d); mover(); },
    // Lleva el cursor al destino en `ms` (700 por defecto), con pointermove reales en cada cuadro.
    ir: (d, ms = 700) => new Promise((ok, no) => {
      if (parado) return no(PARADO);
      ponerCursor();
      let de;
      try { de = { ...pos }; punto(d); } catch (e) { return no(e); }
      const t0 = performance.now();
      const cortar = () => { cancelAnimationFrame(raf); no(PARADO); };
      let raf;
      const paso = (t) => {
        if (parado) return;
        let a;
        try { a = punto(d); } catch (e) { pendientes.delete(cortar); return no(e); }
        const u = ms > 0 ? Math.min(1, (t - t0) / ms) : 1;
        const f = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; // cúbica suave
        pos = { x: de.x + (a.x - de.x) * f, y: de.y + (a.y - de.y) * f };
        mover();
        if (u < 1) raf = requestAnimationFrame(paso); else { pendientes.delete(cortar); ok(); }
      };
      pendientes.add(cortar);
      raf = requestAnimationFrame(paso);
    }),
    pausa: (ms) => esperar(ms),
    // Prende el hover de un elemento en el lugar, sin cursor dibujado, y apagar() lo saca: para mostrar hovers y estados.
    prender: (d) => {
      if (parado) throw PARADO;
      const el = elemento(d);
      pos = punto(el);
      hover(el);
    },
    apagar: () => {
      if (parado) throw PARADO;
      pos = { x: -1, y: -1 };
      hover(null);
    },
    // Aprieta el botón principal donde está el cursor.
    apretar: async () => {
      if (apretado) return;
      const el = bajo();
      if (!el) return;
      apretado = { el };
      dibujar();
      const ev = mandar("pointerdown", el, { buttons: 1 });
      if (!ev.defaultPrevented) mandar("mousedown", el, { buttons: 1 });
      await esperar(60);
    },
    // Suelta; si cae en lo mismo que apretó, hace el clic.
    soltar: async () => {
      if (!apretado) return;
      const { el: abajo } = apretado;
      const el = capturado && capturado.isConnected ? capturado : bajo();
      apretado = null;
      dibujar();
      if (el) { mandar("pointerup", el, { buttons: 0 }); mandar("mouseup", el, { buttons: 0 }); }
      capturado = null;
      if (el && abajo.isConnected) {
        const comun = cadena(el).find((e) => e.contains(abajo));
        if (comun) mandar("click", comun, { buttons: 0, detail: 1 });
      }
      await esperar(60);
    },
    // Ir al destino y hacer clic (o, con `ms`, tardar ese tiempo en llegar).
    clic: async (d, ms = 600) => { await api.ir(d, ms); await esperar(80); await api.apretar(); await esperar(70); await api.soltar(); },
    // Una tecla («Enter», «Escape», «Tab», «ArrowDown», « »), con { shift: true } o { ctrl: true }. Tab mueve el foco y
    // Enter o espacio activan el botón o link con foco, como el navegador.
    tecla: async (key, o = {}) => {
      const el = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
      const m = { key, code: key.length === 1 ? (key === " " ? "Space" : "Key" + key.toUpperCase()) : key, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, altKey: !!o.alt, metaKey: !!o.meta };
      const kd = el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, view: window, ...m }));
      teclas.add(key);
      await esperar(80);
      if (kd) {
        if (key === "Tab") {
          const f = [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null || x === document.activeElement);
          const i = f.indexOf(document.activeElement), n = o.shift ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length;
          f[n]?.focus();
        } else if ((key === "Enter" && el.matches?.("a[href],button,summary,[role=button]")) || (key === " " && el.matches?.("button,summary,[role=button]"))) el.click();
      }
      el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, composed: true, view: window, ...m }));
      teclas.delete(key);
      await esperar(60);
    },
    // Escribe un texto en el campo con foco, letra por letra (eventos input reales).
    escribir: async (texto, ms = 70) => {
      for (const c of String(texto)) { document.execCommand("insertText", false, c); await esperar(ms); }
    },
    posicion: () => ({ ...pos }),
  };

  // ---- Limpieza: no deja nada colgado ----
  let reiniciar = null;
  const limpiar = () => {
    if (apretado) {
      const { el } = apretado;
      apretado = null;
      if (el.isConnected) { mandar("pointercancel", el, { buttons: 0 }); mandar("lostpointercapture", el, { buttons: 0 }); }
    }
    capturado = null;
    for (const k of teclas) document.activeElement?.dispatchEvent(new KeyboardEvent("keyup", { key: k, bubbles: true }));
    teclas.clear();
    if (ultimo) { for (const e of cadena(ultimo)) e.removeAttribute("data-demo-hover"); ultimo = null; }
    document.querySelectorAll("[data-demo-hover]").forEach((e) => e.removeAttribute("data-demo-hover"));
    cursorEl?.remove();
    cursorEl = null;
  };
  const parar = (porUsuario) => {
    if (!corriendo && !porUsuario) return;
    parado = true;
    for (const c of [...pendientes]) c();
    pendientes.clear();
    const arrastraba = !!capturado;
    limpiar();
    // Si la frenó quien mira, la opción queda como está: redibujarla ahora le saca lo que está tocando. Un arrastre a
    // medio hacer sí vuelve al principio.
    if (reiniciar && (!porUsuario || arrastraba)) try { reiniciar(); } catch {}
    corriendo = false;
    estado("parada");
  };

  // ---- Ejecución ----
  const correr = async (fn, o, { bucle }) => {
    corriendo = true; parado = false; reiniciar = o.reiniciar || null;
    estado("corriendo");
    try {
      do {
        await fn(api);
        limpiar();
        await esperar(0);
        if (reiniciar) reiniciar();
        if (bucle) await esperar(o.entre ?? 900);
      } while (bucle);
      corriendo = false;
      estado("manual");
    } catch (e) {
      if (e !== PARADO) {
        limpiar();
        corriendo = false;
        RAIZ.dataset.demoError = String(e?.message || e);
        estado("error");
        console.error(e);
      }
    }
  };

  // El usuario toma el control: lo primero que toca la frena para siempre.
  const delUsuario = (e) => {
    if (!e.isTrusted || (e.target?.closest && e.target.closest("[data-demo-ui]"))) return;
    if (corriendo) parar(true); else if (RAIZ.dataset.demo === "esperando") { parado = true; estado("parada"); }
  };
  for (const t of ["pointerdown", "touchstart", "keydown"]) addEventListener(t, delUsuario, { capture: true, passive: true });

  const iniciar = (fn, o = {}) => {
    if (window.__demoIniciada) return console.warn("demo: solo una por opción; se ignora la segunda");
    window.__demoIniciada = true;
    if (/[?&]quieto=1/.test(location.search)) return estado("quieta");
    const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducido) {
      estado("manual");
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-demo-ui", "");
      b.textContent = en ? "Play" : "Ver";
      b.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:2147483647;min-width:44px;min-height:32px;padding:4px 14px;border-radius:999px;border:0;background:#111;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.3)";
      b.addEventListener("click", async () => { if (corriendo) return; await correr(fn, o, { bucle: false }); });
      document.body.append(b);
      return;
    }
    estado("esperando");
    const arrancar = async () => {
      try { await esperar(o.espera ?? 1500); } catch { return; }
      if (RAIZ.dataset.demo !== "esperando") return;
      await correr(fn, o, { bucle: true });
    };
    // «esperando» no es «corriendo»: un clic del usuario antes de arrancar también la cancela.
    parado = false;
    if (document.readyState === "complete") arrancar(); else addEventListener("load", arrancar, { once: true });
  };

  window.demo = iniciar;
  for (const [fn, o] of window.__demos || []) { iniciar(fn, o); break; }
  window.__demos = { push: ([fn, o]) => iniciar(fn, o) };
})();

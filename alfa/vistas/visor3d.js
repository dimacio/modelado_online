/* ===========================================================================
   <science-view> sobre 3Dmol — para que las vistas anden fuera de claude.ai
   ---------------------------------------------------------------------------
   Las vistas del sitio y de las poses se escribieron contra el visor de
   claude.ai (/_runtime/science-view-5.js), que SOLO existe adentro del visor
   de artefactos. Servidas desde GitHub Pages o desde servidor.py ese script da
   404 y el panel queda en blanco.

   Esto define el mismo elemento con 3Dmol, que es lo que ya usa la vista de
   cajas. El contrato con las paginas es el que ellas ya usan, y no cambia:

     <science-view id="v1" title="..." style="height:580px">
       <script type="application/json">{"colors":[...], "labels":[...],
                                        "ligands":"spheres"}</script>
       <script type="application/json">{"format":"pdb","contents":"ATOM..."}</script>
     </science-view>

   El JS de las paginas apaga cadenas reemplazando el elemento entero por uno
   nuevo con el PDB filtrado, asi que todo el trabajo va en connectedCallback.

   `at` admite: "A" (cadena), "A:404" (residuo), "A:162-167" (rango) y varias
   separadas por coma: "A:199-208, A:170-174".
   =========================================================================== */
(function () {
  'use strict';

  var GRIS = '#b8b8b8';

  function selecciones(at) {
    // devuelve una lista de selecciones de 3Dmol a partir de un `at`
    return String(at).split(',').map(function (parte) {
      parte = parte.trim();
      if (!parte) return null;
      var i = parte.indexOf(':');
      if (i < 0) return { chain: parte };
      var cadena = parte.slice(0, i).trim();
      var resto = parte.slice(i + 1).trim();
      if (!resto) return { chain: cadena };
      // 3Dmol entiende "162-167" tal cual, y un numero suelto como numero
      return { chain: cadena, resi: /^-?\d+$/.test(resto) ? parseInt(resto, 10) : resto };
    }).filter(Boolean);
  }

  function leerJSON(el) {
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }

  function aviso(caja, texto) {
    caja.innerHTML = '';
    var p = document.createElement('p');
    p.textContent = texto;
    p.style.cssText = 'padding:24px;color:#6b6b6b;font:14px/1.5 system-ui,sans-serif';
    caja.appendChild(p);
  }

  function pintar(sv) {
    var trozos = sv.querySelectorAll(':scope > script[type="application/json"]');
    if (trozos.length < 2) return;
    var cfg = leerJSON(trozos[0]) || {};
    var datos = leerJSON(trozos[1]);
    if (!datos || !datos.contents) return;

    // el lienzo: aparte de los <script>, que se quedan donde estan
    // el elemento lleva su alto en el atributo style; adentro, lienzo arriba y
    // leyenda abajo, para que no se encimen
    sv.style.display = 'flex';
    sv.style.flexDirection = 'column';
    var caja = document.createElement('div');
    caja.style.cssText = 'position:relative;width:100%;flex:1 1 auto;min-height:320px';
    sv.appendChild(caja);

    if (!window.$3Dmol) {
      aviso(caja, 'No se pudo cargar 3Dmol, asi que esta vista no se puede dibujar. ' +
                  'Suele ser falta de conexion o un bloqueo al CDN.');
      return;
    }

    var v;
    try {
      v = window.$3Dmol.createViewer(caja, { backgroundColor: 'white' });
      v.addModel(String(datos.contents), datos.format || 'pdb');

      // la proteina, de fondo
      v.setStyle({}, { cartoon: { color: GRIS } });

      // los ligandos y heteroatomos, menos el agua
      var estiloLig = (cfg.ligands === 'spheres') ? { sphere: { scale: 0.32 } }
                                                  : { stick: { radius: 0.18 } };
      var sinAgua = { hetflag: true, not: { resn: 'HOH' } };
    v.setStyle(sinAgua, estiloLig);

      // los colores que pide la vista, en orden: el ultimo gana, como antes
      (cfg.colors || []).forEach(function (c) {
        if (!c || !c.at) return;
        selecciones(c.at).forEach(function (sel) {
          v.setStyle(sel, { cartoon: { color: c.color }, stick: { color: c.color, radius: 0.18 } });
          // si la seleccion es un ligando, que siga siendo esfera
          var conHet = Object.assign({}, sel, { hetflag: true });
          v.setStyle(conHet, (cfg.ligands === 'spheres')
            ? { sphere: { scale: 0.32, color: c.color } }
            : { stick: { radius: 0.2, color: c.color } });
        });
      });

      (cfg.labels || []).forEach(function (l) {
        if (!l || !l.at) return;
        selecciones(l.at).forEach(function (sel) {
          v.addLabel(String(l.text == null ? '' : l.text), {
            fontSize: 11, fontColor: '#14233b', backgroundColor: 'white',
            backgroundOpacity: 0.78, borderThickness: 1, borderColor: '#14233b',
            alignment: 'center'
          }, sel);
        });
      });

      v.zoomTo();
      v.render();
      // el contenedor puede no tener su alto final cuando corre esto
      setTimeout(function () { try { v.resize(); v.render(); } catch (e) {} }, 60);
      window.addEventListener('resize', function () { try { v.resize(); } catch (e) {} });
    } catch (e) {
      aviso(caja, 'No se pudo dibujar esta estructura: ' + (e && e.message ? e.message : e));
      return;
    }

    // la leyenda, que es como se lee cual color es cual
    var items = (cfg.colors || []).filter(function (c) { return c && c.name; });
    if (items.length) {
      var pie = document.createElement('div');
      pie.style.cssText = 'flex:0 0 auto;display:flex;flex-wrap:wrap;gap:4px 14px;padding:8px 10px;' +
        'font:12px/1.4 system-ui,sans-serif;color:#14233b;border-top:1px solid #d9d9d4';
      items.forEach(function (c) {
        var s = document.createElement('span');
        s.style.cssText = 'display:inline-flex;align-items:center;gap:5px';
        s.innerHTML = '<i style="width:10px;height:10px;border-radius:50%;background:' +
          String(c.color).replace(/"/g, '') + ';display:inline-block"></i>';
        s.appendChild(document.createTextNode(c.name));
        pie.appendChild(s);
      });
      sv.appendChild(pie);
    }
  }

  function cargar(url) {
    return new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = url; s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { mal(new Error('no se pudo cargar ' + url)); };
      document.head.appendChild(s);
    });
  }

  function yaEsta() {
    return !!(window.customElements && window.customElements.get('science-view'));
  }

  function definir() {
    if (yaEsta()) return;           // adentro de claude.ai gana el visor nativo
    // al definirlo, el navegador "actualiza" los <science-view> que ya estan en
    // la pagina y les llama connectedCallback: no hay que recorrerlos a mano
    window.customElements.define('science-view', class extends HTMLElement {
      connectedCallback() {
        if (this._puesto) return;
        this._puesto = true;
        if (!this.style.display) this.style.display = 'block';
        var self = this;
        requestAnimationFrame(function () { pintar(self); });
      }
    });
  }

  function arrancar() {
    if (yaEsta()) return;
    // el visor de claude.ai se inyecta de forma asincrona: le damos tiempo
    // antes de decidir que no esta
    var intentos = 0;
    (function esperar() {
      if (yaEsta()) return;
      if (!window.__sinVisorDeClaude && intentos++ < 12) {
        return setTimeout(esperar, 200);   // hasta ~2,4 s
      }
      if (window.$3Dmol) return definir();
      cargar('https://cdnjs.cloudflare.com/ajax/libs/3Dmol/2.1.0/3Dmol-min.js')
        .then(definir)
        .catch(function () {
          definir();   // igual: cada vista muestra su propio aviso
        });
    })();
  }

  if (document.readyState === 'complete') {
    arrancar();
  } else {
    window.addEventListener('load', arrancar);
  }
})();

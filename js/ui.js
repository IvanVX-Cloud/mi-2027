/* Ayudas que comparten todas las pantallas. */
window.Mi = window.Mi || {};

Mi.ui = (() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Mensaje breve. Con `deshacer`, dura más y ofrece ese botón.
  let temporizador;
  function avisar(texto, deshacer) {
    const m = $('#mensaje');
    const cerrar = () => m.classList.remove('visible');
    m.replaceChildren(crear('span', {}, texto));
    if (deshacer) {
      const b = crear('button', { type: 'button' }, 'Deshacer');
      b.addEventListener('click', () => { cerrar(); deshacer(); }, { once: true });
      m.append(b);
    }
    // Una ventana abierta tapa todo lo demás: el mensaje va dentro de ella.
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(m);
    m.classList.add('visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(cerrar, deshacer ? 8000 : 3500);
  }

  document.addEventListener('close', (ev) => { if (ev.target.contains($('#mensaje'))) document.body.append($('#mensaje')); }, true);

  // Quita elementos de una lista guardada y ofrece deshacerlo.
  // `donde` dice qué objeto la contiene; `cuales` elige los que se van.
  function quitar({ donde = (e) => e, clave, cuales, texto, pintar }) {
    const antes = [...donde(Mi.datos.estado)[clave]];
    const ok = cambiar((e) => { donde(e)[clave] = antes.filter((x) => !cuales(x)); });
    pintar();
    if (!ok) return;
    avisar(texto, () => {
      cambiar((e) => {
        // Cada cosa vuelve a su lugar, sin perder lo que se agregó o cambió mientras tanto.
        const ahora = donde(e)[clave];
        const de = (id) => ahora.find((x) => x.id === id);
        donde(e)[clave] = [
          ...antes.filter((x) => cuales(x) || de(x.id)).map((x) => de(x.id) || x),
          ...ahora.filter((x) => !antes.some((y) => y.id === x.id)),
        ];
      });
      pintar();
    });
  }

  function cambiar(fn) {
    const ok = Mi.datos.cambiar(fn);
    if (!ok) avisar('No se pudo guardar. Revisa el espacio o los permisos del navegador.');
    Mi.menu?.actualizar();
    return ok;
  }

  // Cambia los registros del día que se está viendo y vuelve a dibujar las tarjetas.
  function cambiarDia(fn) {
    Mi.medallas.celebrar(() => cambiar((e) => {
      const clave = Mi.datos.claveVista();
      e.dias[clave] = e.dias[clave] || {};
      fn(e.dias[clave]);
    }));
    Mi.hoy.pintar();
  }

  // Barra de avance: `parte` va de 0 a 1.
  function llenar(barra, parte) {
    barra.firstElementChild.style.transform = `scaleX(${Math.min(1, Math.max(0, parte))})`;
  }

  // Crea un elemento con texto seguro: nunca interpreta lo que escribe la persona como HTML.
  function crear(etiqueta, atributos = {}, ...hijos) {
    const e = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    e.append(...hijos);
    return e;
  }

  // Señala qué falta en un campo. Se ve también dentro de una ventana abierta.
  function reclamar(campo, texto) {
    campo.focus();
    campo.setCustomValidity(texto);
    campo.reportValidity();
    campo.setCustomValidity(''); // para no trabar los demás botones
  }

  const esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Entrega un archivo. En iPhone usa el menú Compartir, porque las descargas fallan en apps instaladas.
  // Devuelve false si la persona lo canceló.
  async function entregarArchivo(nombre, contenido, tipo) {
    if (esApple && navigator.canShare) {
      const archivo = new File([contenido], nombre, { type: tipo });
      if (navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo] });
          return true;
        } catch (error) {
          if (error.name === 'AbortError') return false;
        }
      }
    }
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = crear('a', { href: url, download: nombre });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  }

  // Pide confirmación. Devuelve true solo si la persona acepta.
  function confirmar({ titulo, detalle, aceptar }) {
    const ventana = $('#confirmar');
    $('#t-confirmar').textContent = titulo;
    $('#detalle-confirmar').textContent = detalle;
    ventana.querySelector('[value="si"]').textContent = aceptar;
    ventana.showModal();
    return new Promise((listo) => {
      ventana.querySelector('form').onsubmit = (ev) => listo(ev.submitter?.value === 'si');
      ventana.onclose = () => { if (!ventana.open) listo(false); };
    });
  }

  const numero = new Intl.NumberFormat('es', { maximumFractionDigits: 2, useGrouping: 'always' });

  return { $, $$, avisar, cambiar, cambiarDia, confirmar, crear, llenar, quitar, reclamar, esApple, entregarArchivo, numero: (n) => numero.format(n) };
})();

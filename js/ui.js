/* Ayudas que comparten todas las pantallas. */
window.Mi = window.Mi || {};

Mi.ui = (() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  let temporizador;
  function avisar(texto) {
    const m = $('#mensaje');
    m.textContent = texto;
    m.classList.add('visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(() => m.classList.remove('visible'), 3500);
  }

  function cambiar(fn) {
    const ok = Mi.datos.cambiar(fn);
    if (!ok) avisar('No se pudo guardar. Revisa el espacio o los permisos del navegador.');
    return ok;
  }

  // Cambia los registros de hoy y vuelve a dibujar las tarjetas.
  function cambiarHoy(fn) {
    Mi.medallas.celebrar(() => cambiar((e) => {
      const clave = Mi.datos.claveHoy();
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

  return { $, $$, avisar, cambiar, cambiarHoy, confirmar, crear, llenar, numero: (n) => numero.format(n) };
})();

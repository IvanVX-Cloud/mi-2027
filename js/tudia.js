/* Tarjeta «Tu día»: la agenda y los hábitos propios del día que se está viendo. */
window.Mi = window.Mi || {};

Mi.tudia = (() => {
  const { datos, ui } = Mi;
  const { $, crear } = ui;

  $('#tudia-evento').addEventListener('click', () => Mi.semana.abrir({ fecha: datos.claveVista(), hora: '', texto: '' }));

  function pintar() {
    const clave = datos.claveVista();
    const eventos = datos.eventosDe(clave);
    $('#tudia-eventos').replaceChildren(...eventos.map((e) => {
      const b = crear('button', { type: 'button', class: 'evento' }, crear('span', { class: 'evento-hora' }, e.hora || 'Todo el día'), crear('span', {}, e.texto));
      b.addEventListener('click', () => Mi.semana.abrir(e));
      return crear('li', {}, b);
    }));
    $('#tudia-sin-eventos').hidden = eventos.length > 0;

    const { habitos } = datos.estado.listas;
    const marcas = datos.dia(clave).habitos || {};
    const caja = $('#tudia-habitos');
    const foco = caja.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    caja.replaceChildren(...habitos.map((h) => {
      const casilla = crear('input', { type: 'checkbox', 'data-foco': h.id });
      casilla.checked = marcas[h.id] === true;
      casilla.addEventListener('change', () => Mi.habitos.marcar(h.id, clave, casilla.checked));
      return crear('li', {}, crear('label', { class: 'marca-item' }, casilla, crear('span', {}, h.texto)));
    }));
    if (foco) caja.querySelector(`[data-foco="${foco}"]`)?.focus({ preventScroll: true });
    $('#tudia-sin-habitos').hidden = habitos.length > 0;
    $('#tudia-cuenta').textContent = habitos.length ? `${habitos.filter((h) => marcas[h.id] === true).length} de ${habitos.length}` : '';
  }
  return { pintar };
})();

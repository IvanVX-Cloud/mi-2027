/* Pantalla Hábitos: tus hábitos propios y su calendario mensual. La lista se arma en listas.js. */
window.Mi = window.Mi || {};

Mi.habitos = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const nombreMes = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const enDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

  let elegido = null;
  let salto = 0; // meses de distancia con el actual

  const lista = () => datos.estado.listas.habitos;
  const actual = () => lista().find((h) => h.id === elegido) || lista()[0];

  function marcar(id, clave, valor) {
    cambiar((e) => {
      const dia = e.dias[clave] = e.dias[clave] || {};
      dia.habitos = { ...dia.habitos, [id]: valor };
    });
    Mi.listas.pintar();
    Mi.tudia.pintar();
    pintar();
  }

  // Fila de la lista: casilla para hoy y botón para ver el calendario.
  function fila(item) {
    const hoy = datos.claveHoy();
    const caja = crear('input', { type: 'checkbox', 'data-foco': `${item.id}|hoy`, 'aria-label': `${item.texto}, hecho hoy` });
    caja.checked = datos.dia(hoy).habitos?.[item.id] === true;
    caja.addEventListener('change', () => marcar(item.id, hoy, caja.checked));
    const ver = crear('button', { type: 'button', class: 'habito-ver', 'aria-pressed': actual()?.id === item.id, 'data-foco': `${item.id}|ver` },
      crear('span', {}, item.texto),
      crear('span', { class: 'nota' }, enDias(datos.racha('habitos', item.id).actual)));
    ver.addEventListener('click', () => {
      elegido = item.id;
      Mi.listas.pintar();
      pintar();
    });
    return crear('div', { class: 'habito' }, crear('label', { class: 'marca-item' }, caja), ver);
  }

  function pintar() {
    const item = actual();
    $('#calendario-habito').hidden = !item;
    if (!item) return;
    const { actual: seguidos, record } = datos.racha('habitos', item.id);
    const hoy = datos.fechaDelDia();
    const claveHoy = datos.claveHoy();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth() + salto, 1);
    const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();

    $('#habito-nombre').textContent = item.texto;
    led.pintar($('#habito-racha'), String(seguidos), enDias(seguidos));
    $('#mes-nombre').textContent = nombreMes.format(mes);
    $('#mes-despues').disabled = salto >= 0;

    let hechos = 0;
    const celdas = Array.from({ length: (mes.getDay() + 6) % 7 }, () => crear('span', {}));
    for (let d = 1; d <= cuantos; d++) {
      const fecha = new Date(mes.getFullYear(), mes.getMonth(), d);
      const clave = datos.clave(fecha);
      const si = datos.dia(clave).habitos?.[item.id] === true;
      if (si) hechos++;
      const b = crear('button', {
        type: 'button', class: `${si ? 'hecho' : ''} ${clave === claveHoy ? 'es-hoy' : ''}`,
        'aria-pressed': si, 'aria-label': diaLargo.format(fecha), 'data-foco': clave,
      }, String(d));
      b.disabled = clave > claveHoy;
      b.addEventListener('click', () => marcar(item.id, clave, !si));
      celdas.push(b);
    }
    const mesCaja = $('#mes');
    const foco = mesCaja.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    mesCaja.replaceChildren(...celdas);
    if (foco) mesCaja.querySelector(`[data-foco="${foco}"]`)?.focus({ preventScroll: true });
    $('#habito-datos').textContent = `${enDias(hechos)} en el mes · Récord: ${enDias(record)} seguidos`.replace('1 día seguidos', '1 día');
  }

  $('#mes-antes').addEventListener('click', () => { salto--; pintar(); });
  $('#mes-despues').addEventListener('click', () => { salto = Math.min(0, salto + 1); pintar(); });

  return { fila, pintar, marcar };
})();

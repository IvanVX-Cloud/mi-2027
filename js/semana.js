/* Pantalla Mi semana: agenda de lunes a domingo y resumen de hábitos. */
window.Mi = window.Mi || {};

Mi.semana = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const rango = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const nombreDia = new Intl.DateTimeFormat('es', { weekday: 'long' });
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });

  let salto = 0; // semanas de distancia con la actual
  let editado = null; // id del evento abierto, o null si es nuevo

  function diasVisibles() {
    const hoy = datos.fechaDelDia();
    return datos.semanaDe(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + salto * 7));
  }

  function pintarAgenda(dias) {
    const hoy = datos.claveHoy();
    $('#semana-titulo').textContent = rango.formatRange(dias[0], dias[6]);
    $('#semana-hoy').disabled = salto === 0;

    $('#agenda').replaceChildren(...dias.map((fecha) => {
      const clave = datos.clave(fecha);
      const numero = crear('div', { class: 'dia-numero' });
      led.pintar(numero, String(fecha.getDate()), String(fecha.getDate()));
      const lista = crear('ul', {}, ...datos.eventosDe(clave).map((e) => {
        const b = crear('button', { type: 'button', class: 'evento' }, crear('span', { class: 'evento-hora' }, e.hora || 'Todo el día'), crear('span', {}, e.texto));
        b.addEventListener('click', () => abrir(e));
        return crear('li', {}, b);
      }));
      const mas = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Agregar evento el ${diaLargo.format(fecha)}` }, '+');
      mas.addEventListener('click', () => abrir({ fecha: clave, hora: '', texto: '' }));
      const cabeza = crear('div', { class: 'dia-cabeza' }, crear('h2', {}, nombreDia.format(fecha)), numero);
      if (clave <= hoy) {
        // Tocar un día que ya pasó lo abre en Hoy para corregirlo.
        const ver = crear('button', { type: 'button', class: 'dia-ver', 'aria-label': `Ver o corregir el ${diaLargo.format(fecha)}` });
        ver.addEventListener('click', () => { datos.verDia(clave); location.hash = '#hoy'; });
        cabeza.append(ver);
      }
      return crear('li', { class: `dia vidrio ${clave === hoy ? 'es-hoy' : ''}` },
        cabeza, lista, mas);
    }));
  }

  function pintarResumen(dias) {
    const hoy = datos.claveHoy();
    const claves = dias.map(datos.clave);
    const filas = [
      ...Mi.medallas.posibles().map((m) => ({ nombre: m.nombre, hecho: (c) => m.gana(datos.dia(c), datos.estado.metas) })),
      ...datos.estado.listas.habitos.map((h) => ({ nombre: h.texto, hecho: (c) => datos.dia(c).habitos?.[h.id] === true })),
    ];
    $('#resumen-filas').replaceChildren(...filas.map(({ nombre, hecho }) => {
      const marcas = claves.map((c) => c <= hoy && hecho(c));
      return crear('tr', {},
        crear('th', { scope: 'row' }, nombre),
        ...marcas.map((si, i) => crear('td', {},
          crear('i', { class: `luz ${si ? 'on' : ''} ${claves[i] === hoy ? 'es-hoy' : ''}` }),
          crear('span', { class: 'solo-lector' }, claves[i] > hoy ? 'aún no llega' : si ? 'cumplido' : 'no cumplido'))),
        crear('td', { class: 'total' }, `${marcas.filter(Boolean).length} de 7`));
    }));
  }

  function pintar() {
    if ($('[data-vista="semana"]').hidden) return;
    const dias = diasVisibles();
    pintarAgenda(dias);
    pintarResumen(dias);
  }

  /* ---------- Ventana para agregar o cambiar un evento ---------- */
  const ventana = $('#editor-evento');
  function abrir(evento) {
    editado = evento.id || null;
    $('#t-evento').textContent = editado ? 'Cambiar evento' : 'Nuevo evento';
    $('#evento-texto').value = evento.texto;
    $('#evento-fecha').value = evento.fecha;
    $('#evento-hora').value = evento.hora;
    $('#evento-eliminar').hidden = !editado;
    ventana.showModal();
    $('#evento-texto').focus();
  }
  ventana.querySelector('form').addEventListener('submit', (ev) => {
    const accion = ev.submitter?.value || 'guardar';
    if (accion === 'cancelar') return;
    if (accion === 'eliminar') {
      const id = editado;
      ui.quitar({ clave: 'eventos', cuales: (x) => x.id === id, texto: 'Evento eliminado', pintar: () => Mi.hoy.pintar() });
      return;
    }
    const texto = $('#evento-texto').value.trim();
    const fecha = $('#evento-fecha').value;
    const hora = $('#evento-hora').value;
    if (!texto || !fecha) {
      ev.preventDefault();
      $(texto ? '#evento-fecha' : '#evento-texto').focus();
      return;
    }
    cambiar((e) => {
      const actual = e.eventos.find((x) => x.id === editado);
      if (actual) Object.assign(actual, { texto, fecha, hora });
      else e.eventos.push({ id: datos.nuevoId(), texto, fecha, hora });
    });
    // Si el evento es de otra semana, la agenda va hasta allá.
    const [a, m, d] = fecha.split('-').map(Number);
    const lunes = (f) => { const x = datos.semanaDe(f)[0]; return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()); };
    salto = Math.round((lunes(new Date(a, m - 1, d)) - lunes(datos.fechaDelDia())) / (7 * 86400000));
    Mi.hoy.pintar();
    if ($('[data-vista="semana"]').hidden && fecha !== datos.claveVista()) ui.avisar(`Evento guardado para el ${diaLargo.format(new Date(a, m - 1, d))}`);
  });

  const mover = (n) => { salto = n; pintar(); };
  $('#semana-antes').addEventListener('click', () => mover(salto - 1));
  $('#semana-despues').addEventListener('click', () => mover(salto + 1));
  $('#semana-hoy').addEventListener('click', () => mover(0));

  return { pintar, abrir };
})();

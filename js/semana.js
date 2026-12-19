/* Pantalla Mi semana: agenda de lunes a domingo y resumen de hábitos. */
window.Mi = window.Mi || {};

Mi.semana = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const rango = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const nombreDia = new Intl.DateTimeFormat('es', { weekday: 'long' });
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });

  const diaCorto = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
  const aFecha = (clave) => { const [a, m, d] = clave.split('-').map(Number); return new Date(a, m - 1, d); };

  let salto = 0; // semanas de distancia con la actual
  let editado = null; // id del evento abierto, o null si es nuevo

  function diasVisibles() {
    const hoy = datos.fechaDelDia();
    return datos.semanaDe(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + salto * 7));
  }

  // Hora del evento, con una marca si se repite.
  function horaDe(e) {
    const s = crear('span', { class: 'evento-hora' }, e.hora || 'Todo el día');
    if (e.repite) s.append(crear('span', { 'aria-hidden': 'true' }, ' ↻'), crear('span', { class: 'solo-lector' }, ', se repite'));
    return s;
  }

  // Todo lo de un día, por hora: eventos, clases en vivo y entregas.
  function filasDe(clave) {
    const eventos = datos.eventosDe(clave).map((e) => {
      const b = crear('button', { type: 'button', class: 'evento' }, horaDe(e), crear('span', {}, e.texto));
      b.addEventListener('click', () => abrir(e, clave));
      return { hora: e.hora, li: crear('li', {}, b) };
    });
    return [...eventos, ...Mi.universidad.filasDe(clave)].sort((a, b) => a.hora.localeCompare(b.hora)).map((f) => f.li);
  }

  function pintarAgenda(dias) {
    const hoy = datos.claveHoy();
    $('#semana-titulo').textContent = rango.formatRange(dias[0], dias[6]);
    $('#semana-hoy').disabled = salto === 0;

    $('#agenda').replaceChildren(...dias.map((fecha) => {
      const clave = datos.clave(fecha);
      const numero = crear('div', { class: 'dia-numero' });
      led.pintar(numero, String(fecha.getDate()), String(fecha.getDate()));
      const lista = crear('ul', {}, ...filasDe(clave));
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
    Mi.ano.pintar();
    if (Mi.ano.abierto) return;
    const dias = diasVisibles();
    pintarAgenda(dias);
    pintarResumen(dias);
  }

  /* ---------- Ventana para agregar o cambiar un evento ---------- */
  const ventana = $('#editor-evento');
  let abierto = ''; // día de la repetición que se tocó
  $('#evento-repite').append(...datos.REPETICIONES.map(([valor, nombre]) => crear('option', { value: valor }, nombre)));
  function mostrarRepeticion() {
    const si = $('#evento-repite').value !== '';
    $('#caja-hasta').hidden = !si;
    $('[for="evento-fecha"]').textContent = si ? 'Primer día' : 'Día';
  }
  $('#evento-repite').addEventListener('change', mostrarRepeticion);

  function abrir(evento, clave = evento.fecha) {
    editado = evento.id || null;
    abierto = clave;
    const serie = Boolean(editado && evento.repite);
    $('#evento-repite').value = evento.repite || '';
    $('#evento-hasta').value = evento.hasta || '';
    mostrarRepeticion();
    $('#nota-serie').hidden = !serie;
    $('#evento-saltar').hidden = !serie;
    $('#evento-saltar').textContent = serie ? `Quitar solo el ${diaCorto.format(aFecha(clave))}` : '';
    $('#evento-eliminar').textContent = serie ? 'Eliminar todos' : 'Eliminar';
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
    if (accion === 'saltar') {
      const id = editado;
      const dia = abierto;
      const ponerExcepto = (fn) => {
        cambiar((e) => { const x = e.eventos.find((y) => y.id === id); if (x) x.excepto = fn(x.excepto || []); });
        Mi.hoy.pintar();
      };
      ponerExcepto((l) => [...l, dia]);
      ui.avisar(`Quitado el ${diaCorto.format(aFecha(dia))}`, () => ponerExcepto((l) => l.filter((f) => f !== dia)));
      return;
    }
    const texto = $('#evento-texto').value.trim();
    let fecha = $('#evento-fecha').value;
    const hora = $('#evento-hora').value;
    if (!texto || !fecha) {
      ev.preventDefault();
      if (texto) ui.reclamar($('#evento-fecha'), 'Elige el día.');
      else ui.reclamar($('#evento-texto'), 'Escribe qué tienes.');
      return;
    }
    const repite = $('#evento-repite').value;
    // De lunes a viernes, si empieza en fin de semana parte el lunes.
    while (repite === 'laboral' && [0, 6].includes(aFecha(fecha).getDay())) {
      const f = aFecha(fecha);
      fecha = datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + 1));
    }
    const hasta = repite ? $('#evento-hasta').value : '';
    if (hasta && hasta < fecha) {
      ev.preventDefault();
      ui.reclamar($('#evento-hasta'), 'Debe ser igual o posterior al primer día.');
      return;
    }
    const anterior = datos.estado.eventos.find((x) => x.id === editado);
    const eraSerie = Boolean(anterior?.repite);
    cambiar((e) => {
      const nuevo = { id: editado || datos.nuevoId(), texto, fecha, hora };
      if (repite) Object.assign(nuevo, { repite, hasta, excepto: anterior?.excepto || [] });
      const i = e.eventos.findIndex((x) => x.id === editado);
      if (i >= 0) e.eventos[i] = nuevo;
      else e.eventos.push(nuevo);
    });
    if (eraSerie && repite) { // al cambiar una serie, la agenda se queda donde estaba
      Mi.hoy.pintar();
      return;
    }
    // Si el evento es de otra semana, la agenda va hasta allá.
    irA(fecha);
    const enPantalla = !$('[data-vista="semana"]').hidden || (!$('[data-vista="hoy"]').hidden && fecha === datos.claveVista());
    if (!enPantalla) ui.avisar(`Evento guardado para el ${diaLargo.format(aFecha(fecha))}`);
  });

  // Lleva la agenda a la semana de un día.
  function irA(clave) {
    const lunes = (f) => { const x = datos.semanaDe(f)[0]; return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()); };
    salto = Math.round((lunes(aFecha(clave)) - lunes(datos.fechaDelDia())) / (7 * 86400000));
    Mi.hoy.pintar();
  }

  const mover = (n) => { salto = n; pintar(); };
  $('#semana-antes').addEventListener('click', () => mover(salto - 1));
  $('#semana-despues').addEventListener('click', () => mover(salto + 1));
  $('#semana-hoy').addEventListener('click', () => mover(0));

  return { pintar, abrir, filasDe, irA };
})();

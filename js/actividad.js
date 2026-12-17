/* Tarjetas de actividad: ejercicio, rutina y lectura. */
window.Mi = window.Mi || {};

Mi.actividad = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, numero, cambiar, cambiarDia, llenar } = ui;
  const diaVisto = () => datos.dia(datos.claveVista());

  /* ---------- Ejercicio ---------- */
  const TOPE_PASOS = 100000;
  const formatoDia = new Intl.DateTimeFormat('es', { weekday: 'long' });

  function pintarEjercicio() {
    const dia = diaVisto();
    const { pasos: metaPasos, diasEjercicio } = datos.estado.metas;
    $('#ejercicio-hecho').checked = dia.ejercicio === true;

    let hechos = 0;
    $('#semana-ejercicio').replaceChildren(...datos.semanaDe(datos.fechaVista()).map((fecha, i) => {
      const clave = datos.clave(fecha);
      const hecho = datos.dia(clave).ejercicio === true;
      if (hecho) hechos++;
      const li = crear('li', { class: `${hecho ? 'hecho' : ''} ${clave === datos.claveVista() ? 'es-hoy' : ''}` },
        crear('span', { 'aria-hidden': 'true' }, 'LMMJVSD'[i]),
        crear('span', { class: 'solo-lector' }, `${formatoDia.format(fecha)}: ${hecho ? 'hecho' : 'sin marcar'}`));
      return li;
    }));
    $('#semana-estado').textContent = hechos >= diasEjercicio
      ? `¡Meta semanal cumplida! ${hechos} de ${diasEjercicio} días`
      : `${hechos} de ${diasEjercicio} días ${datos.viendoHoy() ? 'esta' : 'esa'} semana`;

    const pasos = dia.pasos || 0;
    led.pintar($('#led-pasos'), String(pasos), `${pasos} pasos`);
    $('#pasos-estado').textContent = pasos >= metaPasos ? '¡Meta de pasos cumplida!' : `de ${numero(metaPasos)} pasos`;
    llenar($('#pasos-barra'), pasos / metaPasos);
    $('#pasos-total').value = pasos || '';
  }

  const ponerPasos = (n) => cambiarDia((d) => { d.pasos = Math.min(TOPE_PASOS, Math.max(0, Math.round(n) || 0)); });
  $('#ejercicio-hecho').addEventListener('change', (ev) => cambiarDia((d) => {
    if (ev.target.checked) d.ejercicio = true;
    else delete d.ejercicio;
  }));
  $('#pasos-total').addEventListener('change', (ev) => ponerPasos(Number(ev.target.value)));
  $('#pasos-500').addEventListener('click', () => ponerPasos((diaVisto().pasos || 0) + 500));
  $('#pasos-1000').addEventListener('click', () => ponerPasos((diaVisto().pasos || 0) + 1000));

  /* ---------- Rutina ---------- */
  const TOPE_RUTINA = 12;
  let editando = false;

  function pintarRutina() {
    const { rutina } = datos.estado;
    const { rutina: marcas = {} } = diaVisto();
    const hechas = rutina.filter((r) => marcas[r.id] === true).length;
    $('#rutina-cuenta').textContent = rutina.length ? `${hechas} de ${rutina.length}` : '';
    $('#rutina-editar').textContent = editando ? 'Listo' : 'Editar';
    $('#rutina-vista').hidden = editando;
    $('#rutina-edicion').hidden = !editando;
    $('#rutina-agregar').disabled = rutina.length >= TOPE_RUTINA;

    const orden = [...rutina].sort((a, b) => a.hora.localeCompare(b.hora));
    $('#rutina-vista').replaceChildren(...orden.map((r) => {
      const hecha = marcas[r.id] === true;
      const b = crear('button', { type: 'button', class: 'ficha', 'aria-pressed': hecha, 'data-ficha': r.id },
        crear('span', { class: 'ficha-hora' }), crear('span', {}, r.texto));
      led.pintar(b.firstElementChild, r.hora);
      b.addEventListener('click', () => {
        cambiarDia((d) => {
          d.rutina = { ...d.rutina, [r.id]: !hecha };
          // Con toda la rutina hecha, el día ya cuenta como ejercicio.
          if (!hecha && rutina.every((x) => d.rutina[x.id] === true)) d.ejercicio = true;
        });
        $(`[data-ficha="${r.id}"]`)?.focus({ preventScroll: true }); // la ficha se volvió a dibujar
      });
      return b;
    }));
    if (!rutina.length) $('#rutina-vista').append(crear('p', { class: 'nota' }, 'Tu rutina está vacía. Toca Editar para agregar ejercicios.'));
  }

  function pintarEdicion() {
    $('#rutina-filas').replaceChildren(...datos.estado.rutina.map((r) => {
      const hora = crear('input', { type: 'time', class: 'campo', 'aria-label': `Hora de ${r.texto}` });
      const texto = crear('input', { type: 'text', class: 'campo', maxlength: 40, 'aria-label': 'Nombre del ejercicio' });
      const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Quitar ${r.texto}` }, '×');
      hora.value = r.hora;
      texto.value = r.texto;
      const guardar = (campo, valor) => cambiar((e) => {
        const item = e.rutina.find((x) => x.id === r.id);
        if (item) item[campo] = valor;
      });
      hora.addEventListener('change', () => {
        if (hora.value) guardar('hora', hora.value);
        else hora.value = datos.estado.rutina.find((x) => x.id === r.id)?.hora || '08:00';
      });
      texto.addEventListener('change', () => {
        const limpio = texto.value.trim();
        if (limpio) guardar('texto', limpio);
        texto.value = datos.estado.rutina.find((x) => x.id === r.id)?.texto || limpio;
      });
      quitar.addEventListener('click', () => {
        ui.quitar({ clave: 'rutina', cuales: (x) => x.id === r.id, texto: `Quitaste «${r.texto}»`, pintar: () => { pintarEdicion(); Mi.hoy.pintar(); } });
        $('#rutina-agregar').focus();
      });
      return crear('li', {}, hora, texto, quitar);
    }));
  }

  $('#rutina-editar').addEventListener('click', () => {
    editando = !editando;
    if (editando) pintarEdicion();
    pintarRutina();
  });
  $('#rutina-agregar').addEventListener('click', () => {
    cambiar((e) => { e.rutina.push({ id: datos.nuevoId(), texto: 'Nuevo ejercicio', hora: '08:00' }); });
    pintarEdicion();
    pintarRutina();
    $('#rutina-filas li:last-child input[type=text]').select();
  });

  /* ---------- Lectura ---------- */
  const TOPE_PAGINAS = 999;
  const sumar = (lista = []) => lista.reduce((a, b) => a + b, 0);

  function pintarLectura() {
    const paginas = sumar(diaVisto().lectura);
    const meta = datos.estado.metas.paginas;
    const faltan = meta - paginas;
    led.pintar($('#led-paginas'), String(paginas), `${paginas} páginas`);
    llenar($('#paginas-barra'), paginas / meta);
    $('#paginas-meta').textContent = `de ${meta} ${meta === 1 ? 'página' : 'páginas'}`;
    $('#paginas-estado').textContent = faltan <= 0 ? '¡Meta de lectura cumplida!'
      : faltan === 1 ? 'Te falta 1 página.' : `Te faltan ${faltan} páginas.`;
    $('#paginas-deshacer').disabled = paginas === 0;
    for (const b of document.querySelectorAll('[data-paginas]')) b.disabled = paginas + Number(b.dataset.paginas) > TOPE_PAGINAS;
  }
  for (const b of document.querySelectorAll('[data-paginas]')) {
    b.addEventListener('click', () => cambiarDia((d) => { d.lectura = [...(d.lectura || []), Number(b.dataset.paginas)]; }));
  }
  $('#paginas-deshacer').addEventListener('click', () => cambiarDia((d) => { d.lectura = (d.lectura || []).slice(0, -1); }));

  return {
    pintar() {
      pintarEjercicio();
      pintarRutina();
      pintarLectura();
    },
    // Tras importar un respaldo, la edición abierta muestra los datos nuevos.
    refrescarEdicion() { if (editando) pintarEdicion(); },
  };
})();

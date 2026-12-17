/* Listas editables y rachas. Todas comparten agregar, cambiar el texto y quitar. */
window.Mi = window.Mi || {};

Mi.listas = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar, cambiarDia } = ui;
  const diaVisto = () => datos.dia(datos.claveVista());

  // `campo`: dónde se anota la marca de cada día. Sin `campo`, la marca queda hasta que la quites.
  const LISTAS = [
    { clave: 'tareas', titulo: 'Tareas rápidas', vacio: 'Anota algo que puedas resolver pronto.', ejemplo: 'Nueva tarea' },
    { clave: 'gente', titulo: 'Gente que quiero', campo: 'marcas', vacio: 'Agrega a las personas con quienes quieres estar en contacto.', ejemplo: 'Nombre' },
    { clave: 'mente', titulo: 'Mente tranquila', campo: 'marcas', vacio: 'Agrega lo que te da calma.', ejemplo: 'Me calma…' },
    { clave: 'proyectos', titulo: 'Proyectos', vacio: 'Agrega un proyecto que quieras avanzar.', ejemplo: 'Nuevo proyecto' },
    { clave: 'buenos', titulo: 'Para dormir mejor', campo: 'buenos', vacio: 'Agrega un hábito para dormir mejor.', ejemplo: 'Nuevo hábito', soloAlEditar: true },
    { clave: 'rachas', titulo: 'Rachas', vacio: 'Agrega algo que quieras evitar día a día.', ejemplo: 'Días sin…', soloAlEditar: true, fila: filaRacha, campoDia: 'rachas', ayuda: 'Lo que quieres evitar. Toca un día para marcarlo o corregirlo.' },
    { clave: 'habitos', titulo: 'Mis hábitos', vacio: 'Agrega el primer hábito que quieras seguir.', ejemplo: 'Nuevo hábito', fila: Mi.habitos.fila, campoDia: 'habitos',
      ayuda: 'Lo que quieres hacer seguido. Marca los de hoy, o toca uno para ver su mes.', alCambiar: () => Mi.habitos.pintar() },
  ];
  const items = (lista) => datos.estado.listas[lista.clave];
  const marcado = (lista, item) => (lista.campo ? diaVisto()[lista.campo]?.[item.id] === true : Boolean(item.hecha));

  function marcar(lista, item, valor) {
    if (lista.campo) {
      cambiarDia((d) => { d[lista.campo] = { ...d[lista.campo], [item.id]: valor }; });
      return;
    }
    cambiar((e) => {
      const x = e.listas[lista.clave].find((i) => i.id === item.id);
      if (!x) return;
      if (valor) x.hecha = datos.claveHoy();
      else delete x.hecha;
    });
    pintar();
  }

  function casilla(lista, item) {
    const caja = crear('input', { type: 'checkbox', 'data-foco': item.id });
    caja.checked = marcado(lista, item);
    caja.addEventListener('change', () => marcar(lista, item, caja.checked));
    return crear('label', { class: 'marca-item' }, caja, crear('span', {}, item.texto));
  }

  /* ---------- Rachas ---------- */
  const formatoDia = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric' });
  const enDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
  const menosDias = (fecha, n) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - n);

  function marcarRacha(id, clave, valor) {
    cambiar((e) => {
      const dia = e.dias[clave] = e.dias[clave] || {};
      dia.rachas = { ...dia.rachas, [id]: valor };
    });
    pintar();
  }

  function filaRacha(item) {
    const { actual, record } = datos.racha('rachas', item.id);
    const numero = crear('div', { class: 'racha-numero' });
    led.pintar(numero, String(actual), enDias(actual));

    const hoy = datos.claveHoy();
    const hecho = datos.dia(hoy).rachas?.[item.id] === true;
    const boton = crear('button', { type: 'button', class: 'boton boton-suave', 'aria-pressed': hecho, 'data-foco': `${item.id}|hoy` }, hecho ? 'Logrado hoy' : 'Hoy lo logré');
    boton.addEventListener('click', () => marcarRacha(item.id, hoy, !hecho));

    const dias = crear('div', { class: 'semana racha-dias', role: 'group', 'aria-label': `Últimos 7 días de ${item.texto}` });
    for (let i = 6; i >= 0; i--) {
      const fecha = menosDias(datos.fechaDelDia(), i);
      const clave = datos.clave(fecha);
      const si = datos.dia(clave).rachas?.[item.id] === true;
      const b = crear('button', {
        type: 'button', class: `${si ? 'hecho' : ''} ${i === 0 ? 'es-hoy' : ''}`, 'aria-pressed': si,
        'aria-label': formatoDia.format(fecha), 'data-foco': `${item.id}|${clave}`,
      }, 'DLMMJVS'[fecha.getDay()]);
      b.addEventListener('click', () => marcarRacha(item.id, clave, !si));
      dias.append(b);
    }
    return crear('div', { class: 'racha' },
      numero,
      crear('div', { class: 'racha-texto' }, crear('strong', {}, item.texto), crear('span', { class: 'nota' }, `${enDias(actual)} · Récord: ${enDias(record)}`)),
      boton, dias);
  }

  /* ---------- Armado de cada lista ---------- */
  function montar(lista) {
    const caja = $(`[data-lista="${lista.clave}"]`);
    const esTarjeta = caja.classList.contains('tarjeta');
    const tope = datos.TOPES_LISTA[lista.clave];
    let editando = false;

    const editar = crear('button', { type: 'button', class: 'enlace' }, 'Editar');
    const titulo = crear(esTarjeta ? 'h2' : 'h3', {}, lista.titulo);
    const cuenta = crear('p', { class: 'nota' });
    const filas = crear('ul', { class: lista.fila ? 'rachas' : lista.campo ? 'marcas' : 'marcas se-tacha' });
    const campo = crear('input', { type: 'text', class: 'campo', maxlength: 80, placeholder: lista.ejemplo, 'aria-label': `Agregar a ${lista.titulo}`, enterkeyhint: 'done', autocomplete: 'off' });
    const mas = crear('button', { class: 'boton boton-suave redondo', 'aria-label': 'Agregar' }, '+');
    const form = crear('form', { class: 'agregar' }, campo, mas);
    const limpiar = crear('button', { type: 'button', class: 'enlace' }, 'Quitar las hechas');
    caja.append(crear('div', { class: 'fila-titulo' }, titulo, editar), cuenta, filas, form, limpiar);

    function repintar() {
      dibujar(true);
      pintarUnaTarea();
      lista.alCambiar?.();
    }
    const quitarCon = (cuales, texto) => ui.quitar({ donde: (e) => e.listas, clave: lista.clave, cuales, texto, pintar: repintar });

    function filaEdicion(item) {
      const texto = crear('input', { type: 'text', class: 'campo', maxlength: 80, 'aria-label': 'Cambiar texto' });
      const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Quitar ${item.texto}` }, '×');
      texto.value = item.texto;
      texto.addEventListener('change', () => {
        const limpio = texto.value.trim();
        if (limpio) cambiar((e) => { const x = e.listas[lista.clave].find((i) => i.id === item.id); if (x) x.texto = limpio; });
        lista.alCambiar?.();
        texto.value = items(lista).find((i) => i.id === item.id)?.texto || limpio;
      });
      quitar.addEventListener('click', async () => {
        // Rachas y hábitos tienen historia: se pregunta antes de perderla.
        const conHistoria = lista.campoDia && datos.racha(lista.campoDia, item.id).record > 0;
        if (conHistoria) {
          const si = await ui.confirmar({ titulo: `¿Quitar «${item.texto}»?`, detalle: 'También perderás sus días marcados. No se puede deshacer.', aceptar: 'Quitar' });
          if (!si) return;
        }
        if (conHistoria) {
          cambiar((e) => {
            e.listas[lista.clave] = e.listas[lista.clave].filter((i) => i.id !== item.id);
            for (const d of Object.values(e.dias)) delete d[lista.campoDia]?.[item.id];
          });
          repintar();
        } else {
          quitarCon((i) => i.id === item.id, `Quitaste «${item.texto}»`);
        }
        campo.focus();
      });
      return crear('li', { class: 'fila-editar' }, texto, quitar);
    }

    // Mientras editas, las filas no se vuelven a dibujar solas para no perder lo que escribes.
    function dibujar(filasNuevas = !editando) {
      const todos = items(lista);
      const hechos = todos.filter((i) => marcado(lista, i)).length;
      if (filasNuevas) {
        const activo = filas.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
        filas.replaceChildren(...todos.map((i) => (editando ? filaEdicion(i) : crear('li', {}, lista.fila ? lista.fila(i) : casilla(lista, i)))));
        if (activo) filas.querySelector(`[data-foco="${activo}"]`)?.focus({ preventScroll: true });
      }
      editar.textContent = editando ? 'Listo' : 'Editar';
      editar.setAttribute('aria-label', `${editando ? 'Terminar de editar' : 'Editar'} ${lista.titulo}`);
      cuenta.textContent = !todos.length ? lista.vacio
        : lista.fila ? (editando ? `Puedes tener hasta ${tope}.` : lista.ayuda)
        : `${hechos} de ${todos.length}${!lista.campo ? '' : datos.viendoHoy() ? ' hoy' : ' ese día'}`;
      form.hidden = lista.soloAlEditar && !editando;
      campo.disabled = mas.disabled = todos.length >= tope;
      campo.placeholder = todos.length >= tope ? 'Lista llena' : lista.ejemplo;
      limpiar.hidden = Boolean(lista.campo || lista.fila) || !hechos || editando;
    }

    editar.addEventListener('click', () => { editando = !editando; dibujar(true); });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const texto = campo.value.trim();
      if (!texto || items(lista).length >= tope) return;
      cambiar((e) => { e.listas[lista.clave].push({ id: datos.nuevoId(), texto }); });
      campo.value = '';
      repintar();
    });
    limpiar.addEventListener('click', () => {
      quitarCon((i) => Boolean(i.hecha), 'Quitaste las hechas');
      campo.focus();
    });
    return dibujar;
  }

  /* ---------- La única tarea del modo mínimo ---------- */
  function pintarUnaTarea() {
    const tareas = datos.estado.listas.tareas;
    const lista = LISTAS[0];
    const hecha = tareas.some((t) => t.hecha === datos.claveHoy());
    const siguiente = tareas.find((t) => !t.hecha);
    $('#una-tarea').replaceChildren(
      hecha ? crear('p', { class: 'estado' }, '¡Hecho! Con eso basta por hoy.')
        : siguiente ? casilla(lista, siguiente)
        : crear('p', { class: 'nota' }, 'No tienes tareas pendientes. Descansa.'));
  }

  const dibujos = LISTAS.map(montar);
  function pintar(todo) {
    dibujos.forEach((d) => (todo === true ? d(true) : d()));
    pintarUnaTarea();
  }
  return { pintar, refrescar: () => pintar(true) };
})();

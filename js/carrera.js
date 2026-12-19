/* Mi carrera: plan de estudios, requisitos, avance y la próxima matrícula. */
window.Mi = window.Mi || {};

Mi.carrera = (() => {
  const { datos, led, ui, animacion } = Mi;
  const { $, crear, cambiar, reclamar } = ui;
  const vista = $('[data-vista="universidad"]');
  const uni = () => datos.estado.universidad;
  const carrera = () => uni().carrera;
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const PERIODOS = { cuatrimestre: 3, semestre: 2, trimestre: 4 };
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const aFecha = (clave) => { const [a, m, d] = clave.split('-').map(Number); return new Date(a, m - 1, d); };
  const utc = (f) => Date.UTC(f.getFullYear(), f.getMonth(), f.getDate());
  const hoy = () => datos.clave(new Date()); // los plazos de la universidad usan la fecha real
  const faltan = (clave) => Math.round((utc(aFecha(clave)) - utc(new Date())) / 86400000);
  const conAno = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
  const sinAno = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
  // «del 18 al 23 de enero de 2027»
  function entre(inicio, fin) {
    if (inicio === fin) return `el ${conAno.format(aFecha(fin))}`;
    const desde = inicio.slice(0, 7) === fin.slice(0, 7) ? String(aFecha(inicio).getDate()) : (inicio.slice(0, 4) === fin.slice(0, 4) ? sinAno : conAno).format(aFecha(inicio));
    return `del ${desde} al ${conAno.format(aFecha(fin))}`;
  }
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const mesLargo = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
  const dinero = (n) => `₡${ui.numero(Math.round(n))}`;

  /* ---------- Plan listo para cargar ---------- */
  // Fuentes: ficha profesiográfica 2025 (código 00087), matrícula 2027 en uned.ac.cr, aranceles 2026 y
  // artículo 56 del Reglamento General Estudiantil (escala de 0 a 10, se pasa con 7,0, redondeo a medios).
  const UNED = {
    nombre: 'Diplomado en Informática · UNED', periodo: 'cuatrimestre', costo: 46900, otros: 17293,
    cursos: [
      // [bloque, código, nombre, créditos, requisitos]
      ['A', 'HUM-1', 'Humanidades: Autorregulación y Aprendizaje', 3, []], ['A', 'HUM-2', 'Humanidades: Historia', 3, []],
      ['A', '03304', 'Lógica algorítmica', 4, []], ['A', '03068', 'Matemáticas para computación I', 3, []], ['A', '00997', 'Inglés para informática', 3, []],
      ['B', '04038', 'Principios de administración', 3, []], ['B', '03071', 'Lógica para computación', 3, ['03304']],
      ['B', '03069', 'Matemática para computación II', 3, ['03068']], ['B', '03072', 'Inglés para informática II', 3, ['00997']],
      ['B', 'HUM-3', 'Humanidades: Lengua y Literatura', 3, []],
      ['C', '00831', 'Introducción a la programación', 4, ['03069', '03071', '03072']], ['C', '00823', 'Organización de computadoras', 4, ['03071', '03069']],
      ['C', '00226', 'Contabilidad I', 4, []], ['C', '00104', 'Estadística I', 4, []],
      ['D', '00824', 'Programación intermedia', 4, ['00831']], ['D', '00826', 'Base de datos', 3, ['00831']],
      ['D', '03306', 'Arquitectura de computadores', 4, ['00823', '00831']], ['D', '00883', 'Telemática y redes', 3, ['00823', '00831']],
      ['D', 'HUM-4', 'Humanidades: Filosofía y Pensamiento Científico', 3, []],
      ['E', '03300', 'Ingeniería del software', 4, ['00824', '00826']], ['E', '00830', 'Programación avanzada', 4, ['00824', '00826']],
      ['E', '00825', 'Estructura de datos', 3, ['00824']], ['E', '00881', 'Sistemas operativos', 3, ['00824', '00823']],
    ],
    matriculas: [
      { nombre: 'I cuatrimestre 2027', inicio: '2027-01-18', fin: '2027-01-23', dia: '', detalle: 'Diplomado: desde el miércoles 20 a las 6:00 a.m. Primer ingreso: desde el jueves 21, con la admisión ya hecha. No hay matrícula extraordinaria.' },
      { nombre: 'II cuatrimestre 2027', inicio: '2027-05-10', fin: '2027-05-15', dia: '', detalle: 'No hay matrícula extraordinaria. Confirma qué día le toca a tu nivel.' },
      { nombre: 'III cuatrimestre 2027', inicio: '2027-08-30', fin: '2027-09-04', dia: '', detalle: 'No hay matrícula extraordinaria. Confirma qué día le toca a tu nivel.' },
    ],
  };
  const cursoNuevo = (x) => ({ codigo: '', creditos: 3, bloque: '', requisitos: [], aprobado: false, nota: null, elegido: false, clases: [], ...x });

  function cargarUned() {
    const id = (codigo) => `c${codigo}`;
    const { revisada } = uni().escala;
    const conNotas = uni().entregas.some((e) => e.nota !== null);
    cambiar((e) => {
      const { cursos, matriculas, ...resto } = UNED;
      e.universidad.carrera = {
        ...resto, matriculas: matriculas.map((m) => ({ ...m })),
        cursos: cursos.map(([bloque, codigo, nombre, creditos, requisitos]) => cursoNuevo({ id: id(codigo), codigo: codigo.startsWith('HUM') ? '' : codigo, nombre, creditos, bloque, requisitos: requisitos.map(id) })),
      };
      // La escala de la UNED, solo si todavía no habías elegido otra.
      if (!revisada && !conNotas) e.universidad.escala = { minima: 0, maxima: 10, paso: 7, redondeo: 0.5, revisada: true };
    });
    refrescar();
    encender();
    ui.avisar(`Plan cargado: ${plural(UNED.cursos.length, 'curso', 'cursos')}${!revisada && !conNotas ? '. También puse la escala de notas de la UNED' : ''}`);
  }

  /* ---------- Estado de cada curso ---------- */
  const cursoDe = (id) => carrera()?.cursos.find((c) => c.id === id);
  const materiaDe = (c) => uni().materias.find((m) => m.curso === c.id);
  const leFaltan = (c) => c.requisitos.map(cursoDe).filter((r) => r && !r.aprobado);
  function estadoDe(c) {
    if (c.aprobado) return 'aprobado';
    if (materiaDe(c)) return 'cursando';
    const requisitos = leFaltan(c);
    if (!requisitos.length) return 'disponible';
    // Si los requisitos que faltan se están cursando, ya se puede planear.
    return requisitos.every(materiaDe) ? 'pronto' : 'bloqueado';
  }
  // Cursos que dependen de este, directa o indirectamente.
  function abre(c, vistos = new Set()) {
    for (const x of carrera().cursos) {
      if (x.requisitos.includes(c.id) && !vistos.has(x.id)) { vistos.add(x.id); abre(x, vistos); }
    }
    return vistos;
  }
  // Los que más camino abren van primero.
  const convienen = () => carrera().cursos.filter((c) => ['disponible', 'pronto'].includes(estadoDe(c)) && !c.elegido)
    .map((c) => ({ c, n: abre(c).size })).sort((a, b) => b.n - a.n || a.c.bloque.localeCompare(b.c.bloque)).map(({ c }) => c);

  // Cuántos periodos faltan llevando `n` cursos por vez. null si los requisitos se muerden la cola.
  function periodosCon(n) {
    const { cursos } = carrera();
    const largo = new Map();
    const cadena = (c, camino = []) => {
      if (camino.includes(c.id)) return 0;
      if (!largo.has(c.id)) largo.set(c.id, 1 + Math.max(0, ...cursos.filter((x) => x.requisitos.includes(c.id)).map((x) => cadena(x, [...camino, c.id]))));
      return largo.get(c.id);
    };
    const listos = new Set(cursos.filter((c) => c.aprobado || materiaDe(c)).map((c) => c.id));
    let quedan = cursos.filter((c) => !listos.has(c.id));
    let periodos = 0;
    while (quedan.length) {
      const ahora = quedan.filter((c) => c.requisitos.every((r) => listos.has(r) || !cursoDe(r))).sort((a, b) => cadena(b) - cadena(a)).slice(0, n);
      if (!ahora.length) return null;
      ahora.forEach((c) => listos.add(c.id));
      quedan = quedan.filter((c) => !listos.has(c.id));
      periodos++;
    }
    return periodos;
  }

  const proxima = () => [...(carrera()?.matriculas || [])].filter((m) => m.fin >= hoy()).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];

  // Pares de cursos cuyas clases se cruzan.
  function choques(cursos) {
    const minutos = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
    const todas = cursos.flatMap((c) => c.clases.map((k) => ({ c, dia: k.dia, desde: minutos(k.desde), hasta: k.hasta ? minutos(k.hasta) : minutos(k.desde) + 60 })));
    const pares = new Map();
    todas.forEach((a, i) => todas.slice(i + 1).forEach((b) => {
      if (a.c.id !== b.c.id && a.dia === b.dia && a.desde < b.hasta && b.desde < a.hasta) pares.set(`${a.c.id}|${b.c.id}`, `${a.c.nombre} y ${b.c.nombre} chocan el ${DIAS[a.dia - 1]}`);
    }));
    return [...pares.values()];
  }

  /* ---------- Pantalla ---------- */
  let abierta = false;
  let porPeriodo = 4;
  function refrescar() {
    Mi.universidad.pintar();
    Mi.hoy.pintar();
  }
  function mostrar(si) {
    abierta = si;
    Mi.universidad.pintar();
    if (si) encender();
  }
  for (const b of document.querySelectorAll('[data-uni]')) b.addEventListener('click', () => mostrar(b.dataset.uni === 'carrera'));

  const NOMBRES = { aprobado: 'Aprobado', cursando: 'Cursando', disponible: 'Disponible', pronto: 'Cuando apruebes lo que cursas', bloqueado: '' };
  function filaCurso(c) {
    const estado = estadoDe(c);
    const n = abre(c).size;
    const falta = leFaltan(c);
    const texto = [
      c.codigo, plural(c.creditos, 'crédito', 'créditos'),
      estado === 'bloqueado' ? `Pide ${falta[0].nombre}${falta.length > 1 ? ` y ${falta.length - 1} más` : ''}` : c.elegido ? 'En tu próxima matrícula' : NOMBRES[estado],
      c.aprobado && c.nota !== null && `Nota ${Mi.calificaciones.texto(c.nota)}`, estado === 'disponible' && !c.elegido && n && `Abre ${n}`,
    ].filter(Boolean).join(' · ');
    const b = crear('button', { type: 'button', class: `curso ${estado} ${c.elegido ? 'elegido' : ''}` }, crear('i', { 'aria-hidden': 'true' }), crear('span', {}, crear('strong', {}, c.nombre), crear('span', { class: 'nota' }, texto)));
    b.addEventListener('click', () => abrirCurso(c));
    return crear('li', {}, b);
  }

  function pintarAvance() {
    const { nombre, cursos, periodo } = carrera();
    const aprobados = cursos.filter((c) => c.aprobado);
    const creditos = (l) => l.reduce((s, c) => s + c.creditos, 0);
    const [llevas, total] = [creditos(aprobados), creditos(cursos)];
    $('#carrera-nombre').textContent = nombre || 'Mi carrera';
    led.pintar($('#carrera-creditos'), String(llevas), plural(llevas, 'crédito aprobado', 'créditos aprobados'));
    $('#carrera-total').textContent = `de ${total} créditos`;
    $('#carrera-cuenta').textContent = `${aprobados.length} de ${plural(cursos.length, 'curso', 'cursos')}`;
    ui.llenar($('#carrera-barra'), total ? llevas / total : 0);

    const quedan = cursos.some((c) => !c.aprobado);
    $('#carrera-ritmo').hidden = !quedan;
    if (!quedan) return;
    const n = periodosCon(porPeriodo);
    const prox = proxima();
    let cuando = '';
    if (n && prox) {
      const f = aFecha(prox.inicio);
      cuando = `, hacia ${mesLargo.format(new Date(f.getFullYear(), f.getMonth() + (n * 12) / PERIODOS[periodo] - 1, 1))}`;
    }
    $('#ritmo-numero').textContent = porPeriodo;
    $('#ritmo-texto').textContent = n === null ? 'Hay requisitos que se piden entre sí. Revísalos.' : n ? `Terminarías en ${plural(n, periodo, `${periodo}s`)}${cuando}.` : 'Ya estás cursando lo último que te falta.';
    $('#ritmo-menos').disabled = porPeriodo <= 1;
    $('#ritmo-mas').disabled = porPeriodo >= 8;
  }

  function pintarMatricula() {
    const { cursos, costo, otros } = carrera();
    const m = proxima();
    const dias = m ? faltan(m.inicio) : 0;
    $('#matricula-dias').hidden = !m || dias < 1;
    if (m && dias >= 1) led.pintar($('#matricula-dias'), String(dias), plural(dias, 'día', 'días'));
    $('#matricula-titulo').textContent = m ? `Matrícula del ${m.nombre}` : 'Próxima matrícula';
    $('#matricula-cuando').textContent = !m ? 'Agrega la fecha en Datos de la carrera para que te avise.'
      : `${dias >= 1 ? `${dias === 1 ? 'día' : 'días'} para que abra. Es` : 'Está abierta'} ${entre(m.inicio, m.fin)}.${m.dia ? ` Tu día: ${diaLargo.format(aFecha(m.dia)).replace(',', '')}.` : ''}`;
    $('#matricula-detalle').textContent = m?.detalle || '';

    const elegidos = cursos.filter((c) => c.elegido);
    $('#matricula-cursos').replaceChildren(...elegidos.map((c) => {
      const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Quitar ${c.nombre}` }, '×');
      quitar.addEventListener('click', () => elegir(c.id, false));
      const ver = crear('button', { type: 'button', class: 'tarjeta-ver' }, crear('strong', {}, c.nombre), crear('span', { class: 'nota' }, [c.codigo, plural(c.creditos, 'crédito', 'créditos')].filter(Boolean).join(' · ')));
      ver.addEventListener('click', () => abrirCurso(c));
      return crear('li', {}, ver, quitar);
    }));
    const creditos = elegidos.reduce((s, c) => s + c.creditos, 0);
    $('#matricula-total').textContent = elegidos.length
      ? `${plural(elegidos.length, 'curso', 'cursos')} · ${plural(creditos, 'crédito', 'créditos')}${costo ? ` · unos ${dinero(elegidos.length * costo + otros)}` : ''}`
      : 'Elige los cursos que quieres llevar y verás los créditos y el costo aproximado.';
    const avisos = [...choques(elegidos), ...elegidos.filter((c) => !['disponible', 'pronto'].includes(estadoDe(c))).map((c) => `${c.nombre} pide ${leFaltan(c).map((r) => r.nombre).join(' y ')}`)];
    $('#matricula-avisos').replaceChildren(...avisos.map((t) => crear('li', {}, t)));
    $('#matricula-hecha').hidden = !elegidos.length;

    const sugeridos = convienen().slice(0, 5);
    $('#caja-sugeridos').hidden = !sugeridos.length;
    $('#matricula-sugeridos').replaceChildren(...sugeridos.map((c) => {
      const n = abre(c).size;
      const b = crear('button', { type: 'button', class: 'pastilla', 'aria-label': `Agregar ${c.nombre}${n ? `, abre ${n} cursos` : ''}` }, `+ ${c.nombre}${n ? ` (abre ${n})` : ''}`);
      b.addEventListener('click', () => { animacion.chispas(puntoDe(b), 14); elegir(c.id, true); });
      return b;
    }));
  }
  const puntoDe = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  function elegir(id, si) {
    cambiar(() => { cursoDe(id).elegido = si; });
    refrescar();
  }

  function pintar() {
    vista.classList.toggle('viendo-carrera', abierta);
    for (const b of document.querySelectorAll('[data-uni]')) b.setAttribute('aria-pressed', (b.dataset.uni === 'carrera') === abierta);
    if (!abierta) return;
    const hay = Boolean(carrera());
    $('#carrera-vacia').hidden = hay;
    $('#t-carrera').hidden = $('#t-matricula').hidden = $('#bloques-carrera').hidden = !hay;
    if (!hay) return;
    pintarAvance();
    pintarMatricula();
    const { cursos } = carrera();
    const bloques = [...new Set(cursos.map((c) => c.bloque))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    $('#bloques-carrera').replaceChildren(...bloques.map((bloque) => {
      const suyos = cursos.filter((c) => c.bloque === bloque);
      return crear('article', { class: 'tarjeta vidrio' },
        crear('div', { class: 'fila-titulo' }, crear('h3', {}, bloque ? `Bloque ${bloque}` : 'Cursos'), crear('span', { class: 'nota' }, `${suyos.filter((c) => c.aprobado).length} de ${suyos.length}`)),
        crear('ul', { class: 'cursos' }, ...suyos.map(filaCurso)));
    }));
  }
  function encender() {
    if (!animacion.activa) return;
    [...vista.querySelectorAll('.curso i')].slice(0, 40).forEach((e, i) => e.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.35)', offset: 0.7 }, { transform: 'none' }], { duration: 420, delay: 120 + i * 22, fill: 'backwards' }));
  }
  $('#ritmo-menos').addEventListener('click', () => { porPeriodo--; pintarAvance(); });
  $('#ritmo-mas').addEventListener('click', () => { porPeriodo++; pintarAvance(); });
  $('#cargar-uned').addEventListener('click', cargarUned);
  $('#carrera-mano').addEventListener('click', () => {
    cambiar((e) => { e.universidad.carrera = { nombre: '', periodo: 'cuatrimestre', costo: 0, otros: 0, cursos: [], matriculas: [] }; });
    refrescar();
    abrirDatos();
  });

  // Pasa los cursos elegidos a Mis materias.
  $('#matricula-hecha').addEventListener('click', async () => {
    const elegidos = carrera().cursos.filter((c) => c.elegido);
    const caben = datos.TOPE_MATERIAS - uni().materias.length;
    if (elegidos.length > caben) { ui.avisar(`Solo caben ${datos.TOPE_MATERIAS} materias. Elimina las que ya no llevas.`); return; }
    const si = await ui.confirmar({
      titulo: '¿Ya matriculaste estos cursos?', detalle: `${elegidos.map((c) => c.nombre).join(', ')}. Pasarán a Mis materias, donde podrás poner su enlace y sus entregas.`, aceptar: 'Sí, pasarlos',
    });
    if (!si) return;
    const ids = elegidos.map((c) => c.id);
    cambiar((e) => {
      const { materias } = e.universidad;
      for (const c of elegidos) {
        const usos = (color) => materias.filter((x) => x.color === color).length;
        const color = [...datos.COLORES_MATERIA].sort((a, b) => usos(a) - usos(b))[0];
        materias.push({ id: datos.nuevoId(), nombre: c.nombre.slice(0, 80), profesor: '', enlace: '', vivo: '', color, clases: c.clases.map((k) => ({ ...k })), inicio: '', fin: '', modulos: 0, vistos: 0, curso: c.id });
        c.elegido = false;
      }
    });
    mostrar(false);
    Mi.hoy.pintar();
    animacion.fiesta();
    ui.avisar('¡Listo! Ya están en Mis materias', () => {
      cambiar((e) => {
        e.universidad.materias = e.universidad.materias.filter((m) => !ids.includes(m.curso));
        for (const c of carrera().cursos) if (ids.includes(c.id)) c.elegido = true;
      });
      refrescar();
    });
  });

  /* ---------- Ventana de un curso ---------- */
  const vCurso = $('#editor-curso');
  let editado = null; // id, o null si es nuevo

  function abrirCurso(c) {
    editado = c?.id || null;
    const estado = c && estadoDe(c);
    $('#t-curso').textContent = c?.nombre || 'Nuevo curso';
    const dependen = c ? [...abre(c)].map(cursoDe) : [];
    $('#curso-resumen').textContent = c ? [c.codigo, plural(c.creditos, 'crédito', 'créditos'), c.bloque && `Bloque ${c.bloque}`].filter(Boolean).join(' · ') : 'Escribe sus datos como salen en tu plan de estudios.';
    $('#curso-requisitos').replaceChildren(...(c?.requisitos || []).map(cursoDe).filter(Boolean).map((r) => crear('li', { class: r.aprobado ? 'listo' : '' }, `${r.aprobado ? '✓' : materiaDe(r) ? 'Cursando:' : 'Falta:'} ${r.nombre}`)));
    $('#caja-requisitos').hidden = !c?.requisitos.length;
    $('#curso-abre').hidden = !dependen.length;
    $('#curso-abre').textContent = `Abre el camino a ${dependen.map((x) => x.nombre).join(', ')}.`;
    $('#caja-curso-estado').hidden = !c;
    $('#curso-aprobado').checked = Boolean(c?.aprobado);
    $('#curso-nota').value = c && c.nota !== null ? Mi.calificaciones.texto(c.nota) : notaFinal(c);
    $('#curso-elegido').checked = Boolean(c?.elegido);
    $('#curso-elegido').disabled = !['disponible', 'pronto'].includes(estado) && !c?.elegido;
    $('#curso-horario').replaceChildren(...(c?.clases || []).map(Mi.universidad.filaClase));
    acomodarEstado();
    // Datos
    $('#curso-nombre').value = c?.nombre || '';
    $('#curso-codigo').value = c?.codigo || '';
    $('#curso-creditos').value = c?.creditos ?? 3;
    $('#curso-bloque').value = c?.bloque || '';
    $('#curso-pide').replaceChildren(...carrera().cursos.filter((x) => x.id !== c?.id).map((x) => {
      const caja = crear('input', { type: 'checkbox', value: x.id });
      caja.checked = Boolean(c?.requisitos.includes(x.id));
      return crear('label', { class: 'marca-item' }, caja, crear('span', {}, x.nombre));
    }));
    $('#caja-pide').hidden = !$('#curso-pide').children.length;
    $('#caja-curso-datos').open = !c;
    $('#curso-eliminar').hidden = !c;
    vCurso.showModal();
    vCurso.scrollTop = 0;
    (c ? $('#t-curso') : $('#curso-nombre')).focus();
  }
  // Si la materia ya está toda calificada, propone esa nota.
  function notaFinal(c) {
    const m = c && materiaDe(c);
    if (!m) return '';
    const nota = Mi.calificaciones.final(m.id);
    return nota === null ? '' : Mi.calificaciones.texto(nota);
  }
  function acomodarEstado() {
    const si = $('#curso-aprobado').checked;
    $('#caja-curso-nota').hidden = !si;
    $('#fila-elegido').hidden = si || Boolean(editado && materiaDe(cursoDe(editado)));
    $('#caja-horario').hidden = $('#fila-elegido').hidden || !$('#curso-elegido').checked;
  }
  $('#curso-aprobado').addEventListener('change', acomodarEstado);
  $('#curso-elegido').addEventListener('change', acomodarEstado);
  $('#horario-agregar').addEventListener('click', () => {
    if ($('#curso-horario').children.length >= datos.TOPE_CLASES) return;
    $('#curso-horario').append(Mi.universidad.filaClase());
    $('#curso-horario li:last-child select').focus();
  });
  $('#curso-nuevo').addEventListener('click', () => {
    if (carrera().cursos.length >= datos.TOPE_CURSOS) { ui.avisar('Llegaste al máximo de cursos.'); return; }
    abrirCurso();
  });

  vCurso.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    ev.preventDefault();
    const avisar = (campo, texto) => { if ($('#caja-curso-datos').contains(campo)) $('#caja-curso-datos').open = true; reclamar(campo, texto); };
    const nombre = $('#curso-nombre').value.trim();
    if (!nombre) { avisar($('#curso-nombre'), 'Escribe el nombre del curso.'); return; }
    const creditos = Mi.calificaciones.leerNumero($('#curso-creditos'));
    if (!(creditos >= 0 && creditos <= 30)) { avisar($('#curso-creditos'), 'Escribe un número de 0 a 30.'); return; }
    const aprobado = $('#curso-aprobado').checked;
    const { escala } = uni();
    const nota = aprobado ? Mi.calificaciones.leerNumero($('#curso-nota')) : '';
    if (nota !== '' && !(nota >= escala.minima && nota <= escala.maxima)) { reclamar($('#curso-nota'), `Tu escala va de ${escala.minima} a ${escala.maxima}.`); return; }
    const elegido = !$('#fila-elegido').hidden && $('#curso-elegido').checked;
    const clases = Mi.universidad.leerClases($('#curso-horario'));
    if (!clases) return;
    const eraAprobado = Boolean(editado && cursoDe(editado).aprobado);
    cambiar((e) => {
      const { cursos } = e.universidad.carrera;
      const nuevo = {
        id: editado || datos.nuevoId(), nombre, codigo: $('#curso-codigo').value.trim(), creditos: creditos === '' ? 0 : creditos, bloque: $('#curso-bloque').value.trim(),
        requisitos: [...$('#curso-pide').querySelectorAll('input:checked')].map((x) => x.value), aprobado, nota: nota === '' ? null : nota, elegido, clases,
      };
      const i = cursos.findIndex((x) => x.id === editado);
      if (i >= 0) cursos[i] = nuevo;
      else cursos.push(nuevo);
    });
    vCurso.close();
    refrescar();
    if (!aprobado || eraAprobado) return;
    const todo = carrera().cursos.every((c) => c.aprobado);
    animacion.fiesta();
    ui.avisar(todo ? '¡Terminaste tu carrera! ¡Felicidades!' : `¡Aprobaste ${nombre}!`);
  });
  $('#curso-eliminar').addEventListener('click', () => {
    const c = cursoDe(editado);
    vCurso.close();
    // Los demás dejan de pedirlo mientras no exista; si se deshace, vuelve el requisito.
    ui.quitar({ donde: (e) => e.universidad.carrera, clave: 'cursos', cuales: (x) => x.id === c.id, texto: `Quitaste «${c.nombre}»`, pintar: refrescar });
  });

  /* ---------- Ventana de datos de la carrera ---------- */
  const vDatos = $('#editor-carrera');
  function filaMatricula(m = { nombre: '', inicio: '', fin: '', dia: '', detalle: '' }) {
    const campo = (clase, letrero, tipo, valor) => {
      const c = crear('input', { type: tipo, class: `campo ${clase}`, maxlength: 60, autocomplete: 'off' });
      c.value = valor;
      return crear('label', {}, crear('span', {}, letrero), c);
    };
    const quitar = crear('button', { type: 'button', class: 'enlace' }, 'Quitar');
    const li = crear('li', {}, campo('m-nombre', 'Periodo', 'text', m.nombre), campo('m-inicio', 'Abre', 'date', m.inicio), campo('m-fin', 'Cierra', 'date', m.fin), campo('m-dia', 'Tu día (opcional)', 'date', m.dia), quitar);
    li.dataset.detalle = m.detalle;
    quitar.addEventListener('click', () => { li.remove(); $('#matricula-agregar').focus(); });
    return li;
  }
  function abrirDatos() {
    const c = carrera();
    $('#datos-nombre').value = c.nombre;
    $('#datos-periodo').value = c.periodo;
    $('#datos-costo').value = c.costo ? ui.numero(c.costo) : '';
    $('#datos-otros').value = c.otros ? ui.numero(c.otros) : '';
    $('#datos-matriculas').replaceChildren(...[...c.matriculas].sort((a, b) => a.inicio.localeCompare(b.inicio)).map(filaMatricula));
    vDatos.showModal();
    vDatos.scrollTop = 0;
    $('#t-datos-carrera').focus();
  }
  $('#carrera-datos').addEventListener('click', abrirDatos);
  $('#matricula-agregar').addEventListener('click', () => {
    if ($('#datos-matriculas').children.length >= 12) return;
    $('#datos-matriculas').append(filaMatricula());
    $('#datos-matriculas li:last-child input').focus();
  });
  vDatos.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    ev.preventDefault();
    const monto = (id) => {
      const n = $(id).value.replace(/[₡\s.,]/g, ''); // «₡50.000» y «50000» son lo mismo
      if (/^\d*$/.test(n) && Number(n) <= 1e8) return Number(n);
      reclamar($(id), 'Escribe solo el monto, sin decimales.');
      return null;
    };
    const costo = monto('#datos-costo');
    if (costo === null) return;
    const otros = monto('#datos-otros');
    if (otros === null) return;
    const matriculas = [];
    for (const li of $('#datos-matriculas').children) {
      const [nombre, inicio, fin, dia] = li.querySelectorAll('input');
      if (!nombre.value.trim() && !inicio.value && !fin.value) continue;
      if (!inicio.value) { reclamar(inicio, 'Elige qué día abre.'); return; }
      if (!fin.value || fin.value < inicio.value) { reclamar(fin, 'Debe ser igual o posterior al día en que abre.'); return; }
      if (dia.value && (dia.value < inicio.value || dia.value > fin.value)) { reclamar(dia, 'Debe estar entre los dos días.'); return; }
      matriculas.push({ nombre: nombre.value.trim() || 'próximo periodo', inicio: inicio.value, fin: fin.value, dia: dia.value, detalle: li.dataset.detalle });
    }
    cambiar((e) => { Object.assign(e.universidad.carrera, { nombre: $('#datos-nombre').value.trim(), periodo: $('#datos-periodo').value, costo, otros, matriculas }); });
    vDatos.close();
    refrescar();
  });
  $('#carrera-quitar').addEventListener('click', async () => {
    const si = await ui.confirmar({ titulo: '¿Quitar todo el plan?', detalle: 'Perderás los cursos, lo que marcaste como aprobado y las fechas de matrícula. Tus materias se quedan.', aceptar: 'Quitar' });
    if (!si) return;
    const antes = carrera();
    cambiar((e) => { e.universidad.carrera = null; });
    vDatos.close();
    refrescar();
    ui.avisar('Plan quitado', () => { cambiar((e) => { e.universidad.carrera = antes; }); refrescar(); });
  });

  /* ---------- Para la agenda, el año y el calendario ---------- */
  // [{ fecha, texto, detalle }] con los días importantes de cada matrícula.
  function fechas() {
    return (carrera()?.matriculas || []).flatMap((m) => [
      { fecha: m.inicio, texto: `Abre la matrícula: ${m.nombre}`, detalle: m.detalle },
      ...(m.dia && m.dia !== m.inicio ? [{ fecha: m.dia, texto: `Tu día de matrícula: ${m.nombre}`, detalle: m.detalle }] : []),
      ...(m.fin !== m.inicio ? [{ fecha: m.fin, texto: `Último día de matrícula: ${m.nombre}`, detalle: m.detalle }] : []),
    ]);
  }
  function filasDe(clave) {
    return fechas().filter((f) => f.fecha === clave).map((f) => {
      const b = crear('button', { type: 'button', class: 'evento evento-uni' }, crear('span', { class: 'evento-hora' }, 'Matrícula'), crear('span', {}, f.texto));
      b.addEventListener('click', () => { abierta = true; if (location.hash === '#universidad') mostrar(true); else location.hash = '#universidad'; });
      return { hora: '', li: crear('li', {}, b) };
    });
  }
  // Texto corto para el menú, solo cuando la matrícula está cerca.
  function avisoMenu() {
    const m = proxima();
    if (!m) return '';
    const n = faltan(m.inicio);
    return n > 35 ? '' : n > 0 ? `Matrícula en ${plural(n, 'día', 'días')}` : 'Matrícula abierta';
  }

  return { pintar, filasDe, fechas, avisoMenu, periodosCon, estado: (id) => estadoDe(cursoDe(id)), choques, get abierta() { return abierta; } };
})();

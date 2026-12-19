/* Pantalla Universidad: materias de un campus virtual, clases en vivo, entregas y exámenes. */
window.Mi = window.Mi || {};

Mi.universidad = (() => {
  const { datos, led, ui } = Mi;
  const { $, $$, crear, cambiar, reclamar } = ui;
  const uni = () => datos.estado.universidad;
  const materiaDe = (id) => uni().materias.find((m) => m.id === id);
  const numero = (n) => Mi.calificaciones.texto(n);
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const TIPOS = Object.fromEntries(datos.TIPOS_ENTREGA);
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });

  // Los plazos del campus usan la fecha real, aunque tu día empiece de madrugada.
  const aFecha = (clave) => { const [a, m, d] = clave.split('-').map(Number); return new Date(a, m - 1, d); };
  const utc = (f) => Date.UTC(f.getFullYear(), f.getMonth(), f.getDate());
  const diasPara = (e) => Math.round((utc(aFecha(e.fecha)) - utc(new Date())) / 86400000);
  function vencida(e) {
    const limite = aFecha(e.fecha);
    const [h, m] = (e.hora || '23:59').split(':').map(Number);
    limite.setHours(h, m, 59);
    return !e.hecha && limite < new Date();
  }
  const porFecha = (a, b) => `${a.fecha}${a.hora || '23:59'}`.localeCompare(`${b.fecha}${b.hora || '23:59'}`);
  const pendientes = () => uni().entregas.filter((e) => !e.hecha && e.fecha).sort(porFecha);
  const sinFecha = () => uni().entregas.filter((e) => !e.hecha && !e.fecha);

  function refrescar() {
    pintar();
    Mi.hoy.pintar();
  }
  // Enlace a otra página: se abre aparte y sin darle acceso a esta.
  const enlace = (url, texto, clase, nombre) => {
    const a = crear('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: clase }, texto);
    if (nombre) a.setAttribute('aria-label', nombre);
    return a;
  };

  /* ---------- Entregas ---------- */
  function textoPlazo(e) {
    if (!e.fecha) return 'Sin fecha';
    const n = diasPara(e);
    const cuando = `${diaLargo.format(aFecha(e.fecha)).replace(',', '')}${e.hora ? `, ${e.hora}` : ''}`;
    if (e.hecha) return cuando;
    if (vencida(e)) return n === 0 ? `Venció hoy a las ${e.hora}` : `Venció el ${cuando}`;
    if (n === 0) return `Hoy${e.hora ? ` hasta las ${e.hora}` : ''}`;
    if (n === 1) return `Mañana${e.hora ? ` hasta las ${e.hora}` : ''}`;
    return cuando;
  }

  function marcar(id, hecha) {
    const poner = (v) => {
      cambiar((x) => { const e = x.universidad.entregas.find((y) => y.id === id); if (e) e.hecha = v; });
      refrescar();
    };
    poner(hecha);
    if (hecha) ui.avisar('¡Una menos!', () => poner(false));
  }

  function filaEntrega(e) {
    const materia = materiaDe(e.materia);
    const n = e.fecha ? diasPara(e) : 0;
    const tarde = Boolean(e.fecha) && vencida(e);
    const caja = crear('input', { type: 'checkbox', 'aria-label': `${e.titulo}: hecha` });
    caja.checked = e.hecha;
    caja.addEventListener('change', () => marcar(e.id, caja.checked));
    const cuenta = crear('div', { class: 'plazo' });
    if (!e.hecha && e.fecha) {
      const numero = crear('div', { class: 'plazo-numero' });
      led.pintar(numero, String(Math.min(999, Math.abs(n))), `${Math.abs(n)}`);
      cuenta.append(numero, crear('span', {}, n === 0 ? 'hoy' : `${Math.abs(n) === 1 ? 'día' : 'días'}${tarde ? ' tarde' : ''}`));
    }
    const ver = crear('button', { type: 'button', class: 'entrega-ver' },
      crear('strong', {}, e.titulo),
      crear('span', { class: 'nota' }, [TIPOS[e.tipo], materia?.nombre].filter(Boolean).join(' · ')),
      crear('span', { class: 'nota' }, [textoPlazo(e), e.peso && `Vale ${numero(e.peso)} %`, e.nota !== null && `Nota: ${numero(e.nota)}`].filter(Boolean).join(' · ')));
    ver.addEventListener('click', () => abrirEntrega(e));
    const li = crear('li', { class: `entrega ${tarde ? 'vencida' : ''} ${e.hecha ? 'lista' : ''}`, 'data-color': materia?.color || '' }, cuenta, ver);
    const enlaces = crear('div', { class: 'entrega-enlaces' });
    const plan = Mi.plan.boton(e);
    if (plan) enlaces.append(plan);
    if (e.enlace && !e.hecha) enlaces.append(enlace(e.enlace, 'Abrir ↗', 'enlace', `Abrir ${e.titulo} en el campus`));
    if (enlaces.children.length) li.append(enlaces);
    li.append(crear('label', { class: 'marca-item' }, caja));
    return li;
  }

  function pintarEntregas() {
    const lista = pendientes();
    const hechas = uni().entregas.filter((e) => e.hecha).sort(porFecha).reverse();
    const grupos = [
      ['Se pasó la fecha', lista.filter(vencida)],
      ['Próximos 7 días', lista.filter((e) => !vencida(e) && diasPara(e) <= 7)],
      ['Más adelante', lista.filter((e) => diasPara(e) > 7)],
      ['Sin fecha', sinFecha()],
    ].filter(([, l]) => l.length);
    $('#entregas').replaceChildren(...grupos.map(([titulo, l]) =>
      crear('section', {}, crear('h3', {}, titulo), crear('ul', { class: 'entregas' }, ...l.map(filaEntrega)))));
    $('#entregas-vacio').hidden = grupos.length > 0;
    $('#entregas-vacio').textContent = hechas.length ? 'No tienes nada pendiente. ¡Bien!' : 'Agrega una tarea, un foro o un examen y verás cuántos días faltan.';
    $('#caja-hechas').hidden = !hechas.length;
    $('#titulo-hechas').textContent = `Hechas (${hechas.length})`;
    $('#entregas-hechas').replaceChildren(...hechas.map(filaEntrega));
    $('#entrega-nueva').disabled = uni().entregas.length >= datos.TOPE_ENTREGAS;
  }

  /* ---------- Materias ---------- */
  function textoClases(m) {
    if (!m.clases.length) return 'Sin clases en vivo';
    return m.clases.map((c) => `${DIAS[c.dia - 1]} ${c.desde}${c.hasta ? ` a ${c.hasta}` : ''}`).join(', ').replace(/^./, (l) => l.toUpperCase());
  }
  function tarjetaMateria(m) {
    const suyas = pendientes().filter((e) => e.materia === m.id);
    const editar = crear('button', { type: 'button', class: 'enlace', 'aria-label': `Editar ${m.nombre}` }, 'Editar');
    editar.addEventListener('click', () => abrirMateria(m));
    const acciones = crear('div', { class: 'acciones' });
    const notas = crear('button', { type: 'button', class: 'boton boton-suave', 'aria-label': `Calificaciones de ${m.nombre}` }, 'Calificaciones');
    notas.addEventListener('click', () => Mi.calificaciones.abrir(m));
    if (m.enlace) acciones.append(enlace(m.enlace, 'Ir al curso ↗', 'boton boton-fuerte', `Ir al curso ${m.nombre}`));
    if (m.vivo) acciones.append(enlace(m.vivo, 'Clase en vivo ↗', 'boton boton-suave', `Entrar a la clase en vivo de ${m.nombre}`));
    acciones.append(notas);
    const tarjeta = crear('article', { class: 'tarjeta vidrio materia', 'data-color': m.color },
      crear('div', { class: 'fila-titulo' }, crear('h3', {}, m.nombre), editar));
    if (m.profesor) tarjeta.append(crear('p', { class: 'nota' }, m.profesor));
    tarjeta.append(crear('p', { class: 'nota' }, textoClases(m)),
      crear('p', { class: 'materia-pendiente' }, suyas.length
        ? `${suyas.length} ${suyas.length === 1 ? 'pendiente' : 'pendientes'}. Lo primero: ${suyas[0].titulo}` : 'Nada pendiente'));
    tarjeta.append(...Mi.calificaciones.bloque(m), estudio(m), acciones);
    return tarjeta;
  }
  const enHoras = (min) => [min >= 60 && `${Math.floor(min / 60)} h`, min % 60 && `${min % 60} min`].filter(Boolean).join(' ');
  // Apuntes, tarjetas de repaso y tiempo de foco de la materia.
  function estudio(m) {
    const boton = (texto, nombre, fn) => {
      const b = crear('button', { type: 'button', class: 'enlace', 'aria-label': nombre }, texto);
      b.addEventListener('click', fn);
      return b;
    };
    const apuntes = datos.estado.notas.filter((n) => n.materia === m.id).length;
    const tarjetas = Mi.repaso.cuantas(m.id);
    const hoy = Mi.repaso.paraHoy(m.id);
    const { semana, total } = Mi.foco.tiempoDe(m.id);
    const caja = crear('div', { class: 'materia-estudio' },
      boton(`Apuntes${apuntes ? ` (${apuntes})` : ''}`, `Apuntes de ${m.nombre}`, () => { Mi.notas.filtrar(m.id); location.hash = '#notas'; }),
      boton(`Tarjetas${hoy ? ` (${hoy} hoy)` : tarjetas ? ` (${tarjetas})` : ''}`, `Tarjetas de repaso de ${m.nombre}`, () => Mi.repaso.abrir(m)));
    if (total) caja.append(crear('p', { class: 'nota' }, `Foco: ${semana ? `${enHoras(semana)} en 7 días` : 'nada en 7 días'} · ${enHoras(total)} en total`));
    return caja;
  }
  function pintarMaterias() {
    const { materias, campus } = uni();
    $('#materias').replaceChildren(...materias.map(tarjetaMateria));
    $('#materias-vacio').hidden = materias.length > 0;
    $('#materia-nueva').disabled = materias.length >= datos.TOPE_MATERIAS;
    $('#abrir-campus').hidden = !campus;
    if (campus) $('#abrir-campus').href = campus;
    if (document.activeElement !== $('#campus')) $('#campus').value = campus;
  }

  // Lee un enlace escrito a mano. Devuelve null, y lo señala, si no sirve.
  function leerEnlace(campo) {
    if (!campo.value.trim()) return '';
    const limpio = datos.limpiarEnlace(campo.value);
    if (limpio) return limpio;
    reclamar(campo, 'Ese enlace no parece válido. Cópialo desde el navegador.');
    return null;
  }
  $('#forma-campus').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const url = leerEnlace($('#campus'));
    if (url === null) return;
    cambiar((e) => { e.universidad.campus = url; });
    $('#campus').blur();
    pintar();
    ui.avisar(url ? 'Enlace del campus guardado' : 'Enlace del campus quitado');
  });

  /* ---------- Ventana de materia ---------- */
  const vMateria = $('#editor-materia');
  let materiaAbierta = null;

  function filaClase(c = { dia: 1, desde: '18:00', hasta: '20:00' }) {
    const dia = crear('select', { class: 'campo', 'aria-label': 'Día de la clase' }, ...DIAS.map((d, i) => crear('option', { value: i + 1 }, d[0].toUpperCase() + d.slice(1))));
    const desde = crear('input', { type: 'time', class: 'campo', 'aria-label': 'Empieza a las' });
    const hasta = crear('input', { type: 'time', class: 'campo', 'aria-label': 'Termina a las' });
    const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': 'Quitar esta clase' }, '×');
    dia.value = c.dia;
    desde.value = c.desde;
    hasta.value = c.hasta;
    const li = crear('li', {}, dia, desde, hasta, quitar);
    quitar.addEventListener('click', () => { li.remove(); contarClases(); $('#clase-nueva').focus(); });
    return li;
  }
  // Lee las filas de horario. Devuelve null, y señala el campo, si algo no sirve.
  function leerClases(caja) {
    const clases = [];
    for (const li of caja.children) {
      const [dia, desde, hasta] = li.querySelectorAll('.campo');
      if (!desde.value) { reclamar(desde, 'Pon la hora en que empieza.'); return null; }
      if (hasta.value && hasta.value <= desde.value) { reclamar(hasta, 'Debe terminar después de empezar.'); return null; }
      clases.push({ dia: Number(dia.value), desde: desde.value, hasta: hasta.value });
    }
    return clases.sort((a, b) => a.dia - b.dia || a.desde.localeCompare(b.desde));
  }
  function contarClases() {
    const n = $('#clases').children.length;
    $('#caja-periodo').hidden = n === 0;
    $('#clase-nueva').disabled = n >= datos.TOPE_CLASES;
  }
  $('#clase-nueva').addEventListener('click', () => {
    $('#clases').append(filaClase());
    contarClases();
    $('#clases li:last-child select').focus();
  });

  function abrirMateria(m) {
    materiaAbierta = m?.id || null;
    $('#t-materia').textContent = m ? 'Cambiar materia' : 'Nueva materia';
    $('#materia-nombre').value = m?.nombre || '';
    $('#materia-profesor').value = m?.profesor || '';
    $('#materia-enlace').value = m?.enlace || '';
    $('#materia-vivo').value = m?.vivo || '';
    $('#materia-modulos').value = m?.modulos || '';
    $('#materia-inicio').value = m?.inicio || '';
    $('#materia-fin').value = m?.fin || '';
    // A una materia nueva le toca el color menos usado.
    const usos = (c) => uni().materias.filter((x) => x.color === c).length;
    const color = m?.color || [...datos.COLORES_MATERIA].sort((a, b) => usos(a) - usos(b))[0];
    for (const r of $$('[name="color-materia"]')) r.checked = r.value === color;
    $('#clases').replaceChildren(...(m?.clases || []).map(filaClase));
    contarClases();
    $('#materia-eliminar').hidden = !m;
    vMateria.showModal();
    vMateria.scrollTop = 0;
    $('#materia-nombre').focus();
  }
  $('#materia-nueva').addEventListener('click', () => abrirMateria());

  vMateria.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    ev.preventDefault();
    const nombre = $('#materia-nombre').value.trim();
    if (!nombre) { reclamar($('#materia-nombre'), 'Escribe el nombre de la materia.'); return; }
    const url = leerEnlace($('#materia-enlace'));
    if (url === null) return;
    const vivo = leerEnlace($('#materia-vivo'));
    if (vivo === null) return;
    const escritos = Mi.calificaciones.leerNumero($('#materia-modulos'));
    const modulos = escritos === '' ? 0 : escritos;
    if (!Number.isInteger(modulos) || modulos > datos.TOPE_MODULOS) { reclamar($('#materia-modulos'), `Escribe un número de 1 a ${datos.TOPE_MODULOS}.`); return; }
    const clases = leerClases($('#clases'));
    if (!clases) return;
    const inicio = clases.length ? $('#materia-inicio').value : '';
    const fin = clases.length ? $('#materia-fin').value : '';
    if (inicio && fin && fin < inicio) { reclamar($('#materia-fin'), 'Debe ser después de la primera clase.'); return; }
    cambiar((e) => {
      const { materias } = e.universidad;
      const nueva = {
        id: materiaAbierta || datos.nuevoId(), nombre, profesor: $('#materia-profesor').value.trim(), enlace: url, vivo, clases, inicio, fin,
        color: $('[name="color-materia"]:checked').value, modulos, vistos: 0,
        curso: materias.find((m) => m.id === materiaAbierta)?.curso || '',
      };
      const i = materias.findIndex((m) => m.id === materiaAbierta);
      if (i >= 0) nueva.vistos = Math.min(modulos, materias[i].vistos);
      if (i >= 0) materias[i] = nueva;
      else materias.push(nueva);
    });
    vMateria.close();
    refrescar();
  });
  $('#materia-eliminar').addEventListener('click', async () => {
    const m = materiaDe(materiaAbierta);
    if (!m) return;
    const n = uni().entregas.filter((e) => e.materia === m.id).length;
    const t = Mi.repaso.cuantas(m.id);
    const seBorra = [n && `${n} ${n === 1 ? 'entrega' : 'entregas'}`, t && `${t} ${t === 1 ? 'tarjeta de repaso' : 'tarjetas de repaso'}`].filter(Boolean).join(' y ');
    const si = await ui.confirmar({
      titulo: `¿Eliminar «${m.nombre}»?`,
      detalle: `${seBorra ? `También se ${n + t === 1 ? 'borrará' : 'borrarán'} ${seBorra}. ` : ''}Tus apuntes se quedan en Notas. No se puede deshacer.`, aceptar: 'Eliminar',
    });
    if (!si) return;
    cambiar((e) => {
      e.universidad.materias = e.universidad.materias.filter((x) => x.id !== m.id);
      e.universidad.entregas = e.universidad.entregas.filter((x) => x.materia !== m.id);
      e.universidad.tarjetas = e.universidad.tarjetas.filter((x) => x.materia !== m.id);
      for (const x of e.notas) if (x.materia === m.id) x.materia = '';
    });
    vMateria.close();
    refrescar();
  });

  /* ---------- Ventana de entrega ---------- */
  const vEntrega = $('#editor-entrega');
  let entregaAbierta = null;
  $('#entrega-tipo').append(...datos.TIPOS_ENTREGA.map(([v, n]) => crear('option', { value: v }, n)));

  function abrirEntrega(e) {
    entregaAbierta = e?.id || null;
    const { materias } = uni();
    $('#t-entrega').textContent = e ? 'Cambiar entrega' : 'Nueva entrega o examen';
    $('#entrega-materia').replaceChildren(...materias.map((m) => crear('option', { value: m.id }, m.nombre)), crear('option', { value: '' }, 'Sin materia'));
    $('#entrega-materia').value = e ? e.materia : materias[0]?.id || '';
    $('#entrega-titulo').value = e?.titulo || '';
    $('#entrega-tipo').value = e?.tipo || 'tarea';
    $('#entrega-fecha').value = e?.fecha || '';
    $('#entrega-hora').value = e ? e.hora : '23:59'; // el cierre más común en un campus virtual
    $('#entrega-enlace').value = e?.enlace || '';
    $('#entrega-peso').value = e?.peso ? numero(e.peso) : '';
    $('#entrega-nota').value = e && e.nota !== null ? numero(e.nota) : '';
    $('#entrega-eliminar').hidden = !e;
    vEntrega.showModal();
    vEntrega.scrollTop = 0;
    $('#entrega-titulo').focus();
  }
  $('#entrega-nueva').addEventListener('click', () => abrirEntrega());

  vEntrega.querySelector('form').addEventListener('submit', (ev) => {
    const accion = ev.submitter?.value;
    if (accion === 'cancelar') return;
    if (accion === 'eliminar') {
      const id = entregaAbierta;
      ui.quitar({ donde: (e) => e.universidad, clave: 'entregas', cuales: (x) => x.id === id, texto: 'Entrega eliminada', pintar: refrescar });
      return;
    }
    ev.preventDefault();
    const titulo = $('#entrega-titulo').value.trim();
    const fecha = $('#entrega-fecha').value;
    if (!titulo) { reclamar($('#entrega-titulo'), 'Escribe qué tienes que entregar.'); return; }
    const anterior = uni().entregas.find((x) => x.id === entregaAbierta);
    if (!fecha && (!anterior || anterior.fecha)) { reclamar($('#entrega-fecha'), 'Elige la fecha.'); return; }
    const { escala } = uni();
    const peso = Mi.calificaciones.leerNumero($('#entrega-peso'));
    if (peso !== '' && !(peso <= 100)) { reclamar($('#entrega-peso'), 'Escribe un número de 0 a 100.'); return; }
    const nota = Mi.calificaciones.leerNumero($('#entrega-nota'));
    if (nota !== '' && !(nota >= escala.minima && nota <= escala.maxima)) {
      reclamar($('#entrega-nota'), `Tu escala va de ${numero(escala.minima)} a ${numero(escala.maxima)}. Puedes cambiarla en Calificaciones, dentro de tu materia.`);
      return;
    }
    const url = leerEnlace($('#entrega-enlace'));
    if (url === null) return;
    cambiar((e) => {
      const { entregas } = e.universidad;
      const i = entregas.findIndex((x) => x.id === entregaAbierta);
      const nueva = {
        id: entregaAbierta || datos.nuevoId(), titulo, materia: $('#entrega-materia').value, tipo: $('#entrega-tipo').value,
        fecha, hora: $('#entrega-hora').value, enlace: url,
        // Si le pones nota, ya está hecha.
        hecha: Boolean(anterior?.hecha) || (nota !== '' && (anterior?.nota ?? null) === null), peso: peso || null, nota: nota === '' ? null : nota,
        plan: anterior?.plan || null,
      };
      if (i >= 0) entregas[i] = nueva;
      else entregas.push(nueva);
    });
    vEntrega.close();
    refrescar();
  });

  /* ---------- Para la agenda de Hoy y Mi semana ---------- */
  // Devuelve [{ hora, li }] con las clases en vivo y las entregas de un día.
  function filasDe(clave) {
    const clases = datos.clasesDe(clave).map(({ materia: m, desde, hasta }) => {
      const url = m.vivo || m.enlace || uni().campus;
      const partes = [crear('span', { class: 'evento-hora' }, `${desde}${hasta ? `–${hasta}` : ''}`), crear('span', {}, `Clase de ${m.nombre}${url ? ' ↗' : ''}`)];
      let boton;
      if (url) {
        boton = enlace(url, '', 'evento evento-uni');
        boton.append(...partes);
      } else {
        boton = crear('button', { type: 'button', class: 'evento evento-uni' }, ...partes);
        boton.addEventListener('click', () => abrirMateria(m));
      }
      boton.dataset.color = m.color;
      return { hora: desde, li: crear('li', {}, boton) };
    });
    const entregas = uni().entregas.filter((e) => e.fecha === clave).map((e) => {
      const m = materiaDe(e.materia);
      const b = crear('button', { type: 'button', class: `evento evento-uni ${e.hecha ? 'lista' : ''}`, 'data-color': m?.color || '' },
        crear('span', { class: 'evento-hora' }, e.hora || 'Todo el día'),
        crear('span', {}, `${TIPOS[e.tipo]}: ${e.titulo}`, ...(e.hecha ? [crear('span', { class: 'solo-lector' }, ', hecha')] : [])));
      b.addEventListener('click', () => abrirEntrega(e));
      return { hora: e.hora, li: crear('li', {}, b) };
    });
    return [...clases, ...entregas, ...Mi.carrera.filasDe(clave), ...Mi.plan.filasDe(clave), ...Mi.repaso.filasDe(clave)];
  }

  // Tarjeta de Hoy: lo vencido y lo de las próximas dos semanas.
  const urgentes = () => pendientes().filter((e) => diasPara(e) <= 14);
  function pintarHoy() {
    const lista = urgentes();
    $('#uni-hoy').replaceChildren(...lista.slice(0, 4).map(filaEntrega));
    $('#uni-hoy-mas').textContent = lista.length > 4 ? `Ver las ${lista.length}` : 'Ver todo';
  }

  function pintar() {
    if ($('[data-vista="universidad"]').hidden) return;
    Mi.carrera.pintar();
    pintarEntregas();
    Mi.repaso.pintar();
    pintarMaterias();
  }
  function nuevaEntrega(titulo) {
    if (uni().entregas.length >= datos.TOPE_ENTREGAS) { ui.avisar('Llegaste al máximo de entregas.'); return; }
    abrirEntrega();
    $('#entrega-titulo').value = titulo;
    if (titulo) $('#entrega-fecha').focus();
  }
  return { nuevaEntrega, filaClase, leerClases, pintar, pintarHoy, filasDe, hayUrgentes: () => urgentes().length > 0 };
})();

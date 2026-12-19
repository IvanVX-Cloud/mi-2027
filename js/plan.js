/* Plan de estudio: reparte los temas de un examen o proyecto entre los días que faltan. */
window.Mi = window.Mi || {};

Mi.plan = (() => {
  const { datos, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const TODOS = [1, 2, 3, 4, 5, 6, 7];
  const uni = () => datos.estado.universidad;
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const aFecha = (clave) => { const [a, m, d] = clave.split('-').map(Number); return new Date(a, m - 1, d); };
  const masDias = (clave, n) => { const f = aFecha(clave); return datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + n)); };

  /* ---------- Reparto ---------- */
  // Días para estudiar: desde hoy hasta la víspera. Si no queda ninguno, se usa hoy.
  function diasLibres(hasta, dias) {
    const hoy = datos.claveHoy();
    const libres = [];
    for (let c = hoy; c < hasta && libres.length < 400; c = masDias(c, 1)) if (dias.includes(aFecha(c).getDay() || 7)) libres.push(c);
    return libres.length ? libres : [hoy];
  }
  // Los temas hechos conservan su día; los demás se reparten en orden y por igual.
  function repartir(temas, hasta, dias) {
    const libres = diasLibres(hasta, dias);
    const faltan = temas.filter((t) => !t.hecho);
    return temas.map((t) => (t.hecho ? t : { ...t, fecha: libres[Math.floor((faltan.indexOf(t) * libres.length) / faltan.length)] }));
  }
  const desfasado = (temas, hasta) => temas.some((t) => !t.hecho && (t.fecha < datos.claveHoy() || (t.fecha >= hasta && t.fecha !== datos.claveHoy())));

  /* ---------- Ventana ---------- */
  const ventana = $('#editor-plan');
  let abierta = null; // id del examen
  let temas = [];
  let dias = TODOS;
  let cambiado = false; // hay cambios de temas o días sin guardar
  const entrega = () => uni().entregas.find((e) => e.id === abierta);

  const botones = DIAS.map((nombre, i) => {
    const b = crear('button', { type: 'button', 'aria-label': nombre }, 'LMMJVSD'[i]);
    b.addEventListener('click', () => {
      const nuevos = dias.includes(i + 1) ? dias.filter((d) => d !== i + 1) : [...dias, i + 1].sort();
      if (!nuevos.length) return; // hace falta al menos uno
      dias = nuevos;
      rehacer();
    });
    return b;
  });
  $('#plan-dias').append(...botones);

  function rehacer() {
    cambiado = true;
    temas = repartir(temas, entrega().fecha, dias);
    pintar();
  }
  $('#plan-temas').addEventListener('input', () => {
    const renglones = $('#plan-temas').value.split('\n').map((r) => r.trim().slice(0, 120)).filter(Boolean).slice(0, datos.TOPE_TEMAS);
    const antes = [...temas];
    temas = renglones.map((texto) => {
      const i = antes.findIndex((t) => t.texto === texto);
      return i >= 0 ? antes.splice(i, 1)[0] : { texto, hecho: false, fecha: '' };
    });
    rehacer();
  });
  $('#plan-repartir').addEventListener('click', () => { rehacer(); $('#plan-guardar').focus(); });

  function pintar() {
    const { fecha } = entrega();
    botones.forEach((b, i) => {
      b.setAttribute('aria-pressed', dias.includes(i + 1));
      b.classList.toggle('hecho', dias.includes(i + 1));
    });
    const fechas = [...new Set(temas.map((t) => t.fecha))].sort();
    const hoy = datos.claveHoy();
    $('#plan-lista').replaceChildren(...fechas.map((f) => crear('li', {},
      crear('h3', { class: f < hoy && temas.some((t) => t.fecha === f && !t.hecho) ? 'atrasado' : '' }, f === hoy ? 'Hoy' : diaLargo.format(aFecha(f)).replace(',', '')),
      crear('ul', { class: 'marcas se-tacha' }, ...temas.filter((t) => t.fecha === f).map((t) => {
        const caja = crear('input', { type: 'checkbox' });
        caja.checked = t.hecho;
        caja.addEventListener('change', () => {
          t.hecho = caja.checked;
          // Marcar un tema se guarda al momento, salvo que estés cambiando el plan.
          if (!cambiado) guardar();
          resumir();
        });
        return crear('li', {}, crear('label', { class: 'marca-item' }, caja, crear('span', {}, t.texto)));
      })))));
    resumir();
  }
  function resumir() {
    const faltan = temas.filter((t) => !t.hecho).length;
    const { fecha } = entrega();
    const libres = diasLibres(fecha, dias).length;
    $('#plan-resumen').textContent = !temas.length ? 'Escribe los temas y verás aquí qué día te toca cada uno.'
      : !faltan ? '¡Ya estudiaste todos los temas!'
      : faltan > libres ? `Te tocan hasta ${Math.ceil(faltan / libres)} temas por día.`
      : `${faltan} ${faltan === 1 ? 'tema' : 'temas'} en ${libres} ${libres === 1 ? 'día' : 'días'}.`;
    $('#plan-repartir').hidden = !desfasado(temas, fecha);
    $('#plan-guardar').disabled = !temas.length;
  }

  function abrir(e) {
    abierta = e.id;
    temas = (e.plan?.temas || []).map((t) => ({ ...t }));
    dias = e.plan?.dias || TODOS;
    cambiado = false;
    $('#t-plan').textContent = `Plan para ${e.titulo}`;
    $('#plan-fecha').textContent = `Es el ${diaLargo.format(aFecha(e.fecha)).replace(',', '')}. Los temas se reparten hasta el día anterior.`;
    $('#plan-temas').value = temas.map((t) => t.texto).join('\n');
    $('#caja-temas').open = !temas.length;
    $('#plan-quitar').hidden = !e.plan;
    pintar();
    ventana.showModal();
    ventana.scrollTop = 0;
    if (temas.length) $('#t-plan').focus();
    else $('#plan-temas').focus();
  }

  function guardar() {
    cambiar(() => { entrega().plan = { temas: temas.map((t) => ({ ...t })), dias: [...dias] }; });
    Mi.universidad.pintar();
    Mi.hoy.pintar();
  }
  ventana.querySelector('form').addEventListener('submit', (ev) => {
    const accion = ev.submitter?.value;
    const e = entrega();
    if (!e || accion === 'cancelar') return;
    if (accion === 'quitar') {
      const { id } = e;
      const antes = e.plan;
      const poner = (plan) => {
        cambiar(() => { const x = uni().entregas.find((y) => y.id === id); if (x) x.plan = plan; });
        Mi.universidad.pintar();
        Mi.hoy.pintar();
      };
      poner(null);
      ui.avisar('Plan quitado', () => poner(antes));
      return;
    }
    if (temas.length) guardar();
  });

  /* ---------- En la lista de entregas y en la agenda ---------- */
  // Botón del plan de una entrega, o null si no corresponde.
  function boton(e) {
    const vale = e.plan || ['examen', 'proyecto'].includes(e.tipo);
    if (!vale || e.hecha || !e.fecha || e.fecha < datos.claveHoy()) return null;
    const hechos = e.plan?.temas.filter((t) => t.hecho).length;
    const atraso = e.plan && desfasado(e.plan.temas, e.fecha);
    const b = crear('button', { type: 'button', class: `enlace ${atraso ? 'atrasado' : ''}` },
      !e.plan ? 'Hacer plan' : `Plan: ${hechos} de ${e.plan.temas.length}${atraso ? ' · reacomodar' : ''}`);
    b.addEventListener('click', () => abrir(e));
    return b;
  }
  const temasDe = (clave) => uni().entregas.flatMap((e) => (e.plan?.temas || []).filter((t) => t.fecha === clave).map((tema) => ({ entrega: e, tema })));
  function filasDe(clave) {
    return temasDe(clave).map(({ entrega: e, tema }) => {
      const color = uni().materias.find((m) => m.id === e.materia)?.color || '';
      const b = crear('button', { type: 'button', class: `evento evento-uni ${tema.hecho ? 'lista' : ''}`, 'data-color': color },
        crear('span', { class: 'evento-hora' }, 'Estudiar'),
        crear('span', {}, tema.texto, ...(tema.hecho ? [crear('span', { class: 'solo-lector' }, ', hecho')] : [])));
      b.addEventListener('click', () => abrir(e));
      return { hora: '', li: crear('li', {}, b) };
    });
  }

  return { abrir, boton, filasDe, repartir, pendientesDe: (clave) => temasDe(clave).filter(({ tema }) => !tema.hecho).length };
})();

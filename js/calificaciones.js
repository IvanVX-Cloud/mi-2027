/* Calificaciones por materia: promedio, cuánto necesitas para pasar y avance en los módulos del curso. */
window.Mi = window.Mi || {};

Mi.calificaciones = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar, reclamar } = ui;
  const uni = () => datos.estado.universidad;
  const MINIMO = 1e-9; // para que 0,1 + 0,2 no estropee una comparación

  /* ---------- Números ---------- */
  const decimales = (escala) => (escala.maxima <= 20 ? 100 : 10);
  const texto = (n) => String(Math.round(n * 1000) / 1000).replace('.', ',');
  // Un promedio se recorta y lo que falta se sube: así nunca parece que pasas sin haber pasado.
  const abajo = (n, escala) => texto(Math.floor(n * decimales(escala) + 1e-6) / decimales(escala));
  const arriba = (n, escala) => texto(Math.ceil(n * decimales(escala) - 1e-6) / decimales(escala));
  // Lee un número escrito con coma o punto. '' = vacío, NaN = no es un número.
  function leerNumero(campo) {
    const v = campo.value.trim().replace(',', '.');
    if (!v) return '';
    return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
  }

  /* ---------- Cálculo ---------- */
  // Si la universidad redondea a medios, un 6,75 ya cuenta como 7.
  const desde = ({ paso, redondeo }) => paso - (redondeo || 0) / 2;
  function calcular(evaluaciones, escala) {
    const { minima, maxima } = escala;
    const paso = desde(escala);
    const conNota = evaluaciones.filter((e) => e.nota !== null);
    const suma = evaluaciones.reduce((s, e) => s + (e.peso || 0), 0);
    if (suma > 100 + MINIMO) return { tipo: 'pasado', suma };
    const valen = conNota.filter((e) => e.peso);
    const sinPeso = conNota.length - valen.length;
    if (!suma) {
      if (!conNota.length) return { tipo: 'vacio' };
      return { tipo: 'simple', promedio: conNota.reduce((s, e) => s + e.nota, 0) / conNota.length };
    }
    const calificado = valen.reduce((s, e) => s + e.peso, 0);
    if (!calificado) return { tipo: 'sin-notas', sinPeso };
    const puntos = valen.reduce((s, e) => s + e.peso * e.nota, 0) / 100;
    const resta = (100 - calificado) / 100;
    const r = { promedio: (puntos * 100) / calificado, calificado, suma, sinPeso };
    if (resta < MINIMO) return { ...r, tipo: puntos >= paso - MINIMO ? 'aprobada' : 'reprobada' };
    const necesita = (paso - puntos) / resta;
    if (necesita <= minima + MINIMO) return { ...r, tipo: 'segura' };
    if (necesita > maxima + MINIMO) return { ...r, tipo: 'no-alcanza', tope: puntos + resta * maxima };
    return { ...r, tipo: 'necesita', necesita };
  }
  const evaluacionesDe = (id) => uni().entregas.filter((e) => e.materia === id);

  function explicar(r, escala) {
    const paso = `${texto(escala.paso)}${escala.redondeo ? ` (desde ${texto(desde(escala))} redondea)` : ''}`;
    const avisoPeso = r.sinPeso ? ` ${r.sinPeso === 1 ? 'Una nota sin porcentaje no cuenta.' : `${r.sinPeso} notas sin porcentaje no cuentan.`}` : '';
    const falta = r.calificado ? `el ${texto(100 - r.calificado)} % que falta` : '';
    return {
      vacio: 'Aún no tiene notas.',
      pasado: `Los porcentajes suman ${texto(r.suma)} %. Revísalos: no deben pasar de 100.`,
      'sin-notas': `Todavía no hay notas con porcentaje. Se pasa con ${paso}.`,
      simple: 'Es un promedio simple. Pon cuánto vale cada nota para saber cuánto necesitas.',
      aprobada: `¡Aprobada! Se pasaba con ${paso}.`,
      reprobada: `No alcanzó: se pasaba con ${paso}.`,
      segura: 'Ya tienes puntos suficientes para pasar.',
      'no-alcanza': `Con ${falta} llegarías como máximo a ${abajo(r.tope || 0, escala)}, y se pasa con ${paso}. Pregunta si hay recuperación.`,
      necesita: `Necesitas ${arriba(r.necesita || 0, escala)} en promedio en ${falta} para pasar con ${paso}.`,
    }[r.tipo] + avisoPeso;
  }

  // Número LED con el promedio y su explicación.
  function pintarResumen(caja, r, escala) {
    const partes = [];
    if (r.promedio !== undefined) {
      const numero = crear('div', { class: 'promedio-numero' });
      led.pintar(numero, abajo(r.promedio, escala), `Promedio ${abajo(r.promedio, escala)}`);
      partes.push(crear('div', { class: 'promedio' }, numero,
        crear('span', { class: 'nota' }, `de ${texto(escala.maxima)}${r.calificado ? ` · calificado el ${texto(r.calificado)} %` : ''}`)));
    }
    partes.push(crear('p', {}, explicar(r, escala)));
    caja.replaceChildren(...partes);
    caja.dataset.estado = r.tipo;
  }

  /* ---------- En la tarjeta de cada materia ---------- */
  function bloque(m) {
    const { escala } = uni();
    const r = calcular(evaluacionesDe(m.id), escala);
    const partes = [];
    if (r.tipo !== 'vacio') {
      const caja = crear('div', { class: 'resumen-notas' });
      pintarResumen(caja, r, escala);
      partes.push(caja);
    }
    if (m.modulos) partes.push(bloqueModulos(m));
    return partes;
  }

  function bloqueModulos(m) {
    const cuenta = crear('p', { role: 'status' });
    const barra = crear('div', { class: 'barra', 'aria-hidden': 'true' }, crear('i'));
    const boton = (n, signo, nombre) => {
      const b = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `${nombre} en ${m.nombre}` }, signo);
      b.addEventListener('click', () => {
        const antes = uni().materias.find((x) => x.id === m.id);
        if (!antes) return;
        cambiar(() => { antes.vistos = Math.min(antes.modulos, Math.max(0, antes.vistos + n)); });
        mostrar(antes);
        if (n > 0 && antes.vistos === antes.modulos) { ui.avisar('¡Viste todos los módulos!'); Mi.animacion.fiesta(); }
      });
      return b;
    };
    const menos = boton(-1, '−', 'Un módulo menos');
    const mas = boton(1, '+', 'Un módulo más');
    function mostrar({ vistos, modulos }) {
      cuenta.textContent = vistos === modulos ? `¡Módulos completos! ${vistos} de ${modulos}` : `Módulos: ${vistos} de ${modulos}`;
      ui.llenar(barra, vistos / modulos);
      menos.disabled = vistos === 0;
      mas.disabled = vistos === modulos;
    }
    mostrar(m);
    return crear('div', { class: 'modulos' }, crear('div', { class: 'modulos-fila' }, cuenta, menos, mas), barra);
  }

  /* ---------- Ventana de notas ---------- */
  const ventana = $('#editor-notas');
  const filas = $('#filas-notas');
  let materia = null;

  function fila(e = { id: '', titulo: '', peso: null, nota: null, fecha: '' }) {
    const campo = (clase, valor, nombre, mas = {}) => {
      const c = crear('input', { type: 'text', class: `campo ${clase}`, autocomplete: 'off', 'aria-label': nombre, ...mas });
      c.value = valor;
      return c;
    };
    const conLetrero = (t, c) => crear('label', {}, crear('span', { 'aria-hidden': 'true' }, t), c); // el letrero solo se ve en el celular
    const deNumero = { inputmode: 'decimal', maxlength: 7 };
    const de = e.titulo ? ` de ${e.titulo}` : '';
    const li = crear('li', {}, campo('n-titulo', e.titulo, 'Evaluación', { maxlength: 120, placeholder: 'Evaluación' }),
      conLetrero('Vale %', campo('n-peso', e.peso === null ? '' : texto(e.peso), `Cuánto vale, en porcentaje${de}`, { ...deNumero, placeholder: '%' })),
      conLetrero('Nota', campo('n-nota', e.nota === null ? '' : texto(e.nota), `Nota${de}`, { ...deNumero, placeholder: '–' })));
    li.dataset.id = e.id;
    // Lo que tiene fecha se elimina desde la lista de entregas, para no borrarlo por accidente.
    if (!e.fecha) {
      const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Quitar${e.titulo ? ` ${e.titulo}` : ' esta fila'}` }, '×');
      quitar.addEventListener('click', () => { li.remove(); previa(); $('#nota-agregar').focus(); });
      li.append(quitar);
    }
    return li;
  }
  const camposDe = (li) => ['titulo', 'peso', 'nota'].map((c) => li.querySelector(`.n-${c}`));

  const CAMPOS_ESCALA = ['minima', 'maxima', 'paso'];
  const leerEscala = () => ({ ...Object.fromEntries(CAMPOS_ESCALA.map((c) => [c, leerNumero($(`#escala-${c}`))])), redondeo: $('#escala-redondeo').checked ? 0.5 : 0 });
  const escalaSirve = (e) => CAMPOS_ESCALA.every((c) => Number.isFinite(e[c])) && e.minima < e.maxima && e.paso > e.minima && e.paso <= e.maxima && e.maxima <= 1000;

  // Recalcula mientras escribes, con lo que ya se entiende.
  function previa() {
    const escrita = leerEscala();
    const escala = escalaSirve(escrita) ? escrita : uni().escala;
    $('#titulo-escala').textContent = `Escala: de ${texto(escala.minima)} a ${texto(escala.maxima)}, se pasa con ${texto(escala.paso)}`;
    const numero = (c) => { const v = leerNumero(c); return Number.isFinite(v) ? v : null; };
    const evaluaciones = [...filas.children].map((li) => { const [, peso, nota] = camposDe(li); return { peso: numero(peso), nota: numero(nota) }; });
    pintarResumen($('#previa-notas'), calcular(evaluaciones, escala), escala);
    const suma = evaluaciones.reduce((s, e) => s + (e.peso || 0), 0);
    $('#suma-notas').textContent = !suma || suma > 100 + MINIMO ? '' : suma > 100 - MINIMO ? 'Los porcentajes suman 100 %.'
      : `Los porcentajes suman ${texto(suma)} %. El ${texto(100 - suma)} % restante se toma como pendiente.`;
    $('#notas-cabeza').hidden = !filas.children.length;
    $('#nota-agregar').disabled = uni().entregas.length - evaluacionesDe(materia).length + filas.children.length >= datos.TOPE_ENTREGAS;
  }

  function abrir(m) {
    materia = m.id;
    const { escala } = uni();
    $('#t-notas-materia').textContent = `Calificaciones de ${m.nombre}`;
    for (const c of CAMPOS_ESCALA) $(`#escala-${c}`).value = texto(escala[c]);
    $('#escala-redondeo').checked = escala.redondeo === 0.5;
    $('#caja-escala').open = !escala.revisada;
    const lista = evaluacionesDe(m.id).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));
    filas.replaceChildren(...(lista.length ? lista : [undefined]).map((e) => fila(e)));
    previa();
    ventana.showModal();
    ventana.scrollTop = 0;
    $('#t-notas-materia').focus();
  }
  ventana.addEventListener('input', previa);
  $('#nota-agregar').addEventListener('click', () => {
    filas.append(fila());
    previa();
    filas.lastElementChild.querySelector('.campo').focus();
  });

  // Revisa la escala y señala el campo que falla. Devuelve null si algo no sirve.
  function revisarEscala() {
    const e = leerEscala();
    if (escalaSirve(e)) return e;
    $('#caja-escala').open = true;
    const numero = CAMPOS_ESCALA.find((c) => !Number.isFinite(e[c]) || e[c] > 1000);
    if (numero) reclamar($(`#escala-${numero}`), 'Escribe un número de 0 a 1000.');
    else if (e.minima >= e.maxima) reclamar($('#escala-maxima'), 'Debe ser mayor que la mínima.');
    else reclamar($('#escala-paso'), 'Debe estar entre la mínima y la máxima.');
    return null;
  }

  ventana.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    ev.preventDefault();
    const escala = revisarEscala();
    if (!escala) return;
    const leidas = [];
    for (const li of filas.children) {
      const [titulo, peso, nota] = camposDe(li);
      const e = { id: li.dataset.id, titulo: titulo.value.trim(), peso: leerNumero(peso), nota: leerNumero(nota) };
      if (!e.id && !e.titulo && e.peso === '' && e.nota === '') continue; // fila sin usar
      if (!e.titulo) { reclamar(titulo, 'Escribe el nombre de la evaluación.'); return; }
      if (e.peso !== '' && !(e.peso <= 100)) { reclamar(peso, 'Escribe un número de 0 a 100.'); return; }
      if (e.nota !== '' && !(e.nota >= escala.minima && e.nota <= escala.maxima)) {
        reclamar(nota, `Escribe un número de ${texto(escala.minima)} a ${texto(escala.maxima)}.`);
        return;
      }
      leidas.push({ ...e, peso: e.peso || null, nota: e.nota === '' ? null : e.nota });
    }
    cambiar((e) => {
      const { entregas } = e.universidad;
      e.universidad.escala = { ...escala, revisada: true };
      // Solo se quitan las que no tienen fecha y ya no están en la ventana.
      const quedan = entregas.filter((x) => x.materia !== materia || x.fecha || leidas.some((l) => l.id === x.id));
      for (const l of leidas) {
        const actual = quedan.find((x) => x.id === l.id);
        if (actual) {
          if (l.nota !== null && actual.nota === null) actual.hecha = true; // si ya tiene nota, está hecha
          Object.assign(actual, { titulo: l.titulo, peso: l.peso, nota: l.nota });
        } else {
          quedan.push({ ...l, id: datos.nuevoId(), materia, tipo: 'otro', fecha: '', hora: '', enlace: '', hecha: l.nota !== null });
        }
      }
      e.universidad.entregas = quedan;
    });
    ventana.close();
    Mi.universidad.pintar();
    Mi.hoy.pintar();
  });

  // Nota final de una materia ya calificada por completo, con el redondeo de la universidad; si no, null.
  function final(id) {
    const { escala } = uni();
    const r = calcular(evaluacionesDe(id), escala);
    if (!['aprobada', 'reprobada'].includes(r.tipo)) return null;
    return escala.redondeo ? Math.round(r.promedio / escala.redondeo + 1e-9) * escala.redondeo : Math.round(r.promedio * 100) / 100;
  }

  return { calcular, bloque, abrir, leerNumero, texto, final };
})();

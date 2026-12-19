/* Guardado en el navegador, respaldo y cálculo del día. */
window.Mi = window.Mi || {};

Mi.datos = (() => {
  const CLAVE = 'mi2027:datos';
  const CLAVE_DANADA = 'mi2027:datos-danados';
  const VERSION = 1;

  // [valor inicial, mínimo, máximo, salto de los botones]
  const METAS = {
    vasos: [8, 1, 20, 1],
    suenoMin: [7, 4, 12, 0.5],
    suenoMax: [9, 4, 12, 0.5],
    pasos: [8000, 500, 50000, 500],
    diasEjercicio: [4, 1, 7, 1],
    bloquesFoco: [4, 1, 16, 1],
    paginas: [10, 1, 300, 1],
    inicioDia: [4, 0, 8, 1],
  };

  const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

  function ajustar(meta, valor) {
    const [inicial, min, max] = METAS[meta];
    if (typeof valor !== 'number' || !Number.isFinite(valor)) return inicial;
    const paso = meta.startsWith('sueno') ? 0.5 : 1;
    return Math.min(max, Math.max(min, Math.round(valor / paso) * paso));
  }

  // Deja solo valores posibles en los registros de un día.
  function limpiarDia(origen) {
    const d = { ...origen };
    const num = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
    if (num(d.sueno, 0, 12)) d.sueno = Math.round(d.sueno * 2) / 2; else delete d.sueno;
    if (!num(d.animo, 1, 5) || !Number.isInteger(d.animo)) delete d.animo;
    if (Array.isArray(d.agua)) d.agua = d.agua.filter((v) => v === 1 || v === 2).slice(0, 40); else delete d.agua;
    if (!esObjeto(d.buenos)) delete d.buenos;
    if (d.ejercicio !== true) delete d.ejercicio;
    if (num(d.pasos, 0, 100000)) d.pasos = Math.round(d.pasos); else delete d.pasos;
    if (num(d.foco, 0, 50)) d.foco = Math.round(d.foco); else delete d.foco;
    // Bloques de foco de cada materia: { id: cantidad }
    if (esObjeto(d.focoMateria)) d.focoMateria = Object.fromEntries(Object.entries(d.focoMateria).filter(([, v]) => Number.isInteger(v) && v > 0 && v <= 50));
    else delete d.focoMateria;
    if (Array.isArray(d.lectura)) d.lectura = d.lectura.filter((v) => Number.isInteger(v) && v > 0 && v <= 100); else delete d.lectura;
    for (const campo of ['rutina', 'marcas', 'rachas', 'habitos']) if (!esObjeto(d[campo])) delete d[campo];
    if (d.minimo !== true) delete d.minimo;
    return d;
  }
  function limpiarDias(origen) {
    if (!esObjeto(origen)) return {};
    return Object.fromEntries(Object.entries(origen)
      .filter(([clave, d]) => /^\d{4}-\d{2}-\d{2}$/.test(clave) && esObjeto(d))
      .map(([clave, d]) => [clave, limpiarDia(d)]));
  }

  const RUTINA_INICIAL = [
    { id: 'estirar', texto: 'Estirar', hora: '07:30' },
    { id: 'caminar', texto: 'Caminar', hora: '13:00' },
    { id: 'fuerza', texto: 'Fuerza', hora: '18:30' },
  ];
  let ultimoId = 0;
  const nuevoId = () => `i${Date.now().toString(36)}-${(ultimoId++).toString(36)}`;

  const TOPES_LISTA = { tareas: 30, gente: 30, mente: 30, proyectos: 30, buenos: 12, rachas: 6, habitos: 12 };
  const LISTAS_INICIALES = {
    tareas: [],
    gente: [],
    mente: [['respirar', 'Respirar 5 minutos'], ['sincelular', 'Caminar sin celular'], ['gracias', 'Escribir algo que agradezco']],
    proyectos: [],
    buenos: [['cena', 'Cenar ligero y temprano'], ['cafe', 'Sin café desde la tarde'], ['pantallas', 'Pantallas lejos 1 hora antes'],
      ['cuarto', 'Cuarto oscuro y fresco'], ['horario', 'Acostarme a la misma hora']],
    rachas: [['scroll', 'Sin scrollear de noche']],
    habitos: [],
  };
  function limpiarListas(origen) {
    const x = esObjeto(origen) ? origen : {};
    const usados = new Set();
    return Object.fromEntries(Object.entries(LISTAS_INICIALES).map(([clave, inicial]) => {
      if (!Array.isArray(x[clave])) return [clave, inicial.map(([id, texto]) => ({ id, texto }))];
      const items = x[clave].filter((i) => esObjeto(i) && typeof i.texto === 'string' && i.texto.trim()).slice(0, TOPES_LISTA[clave]);
      return [clave, items.map((i) => {
        const id = typeof i.id === 'string' && /^[\w-]{1,40}$/.test(i.id) && !usados.has(i.id) ? i.id : nuevoId();
        usados.add(id);
        const limpio = { id, texto: i.texto.trim().slice(0, 80) };
        if (typeof i.hecha === 'string') limpio.hecha = i.hecha.slice(0, 10);
        return limpio;
      })];
    }));
  }

  const COLORES_NOTA = ['violeta', 'rosa', 'azul', 'verde', 'ambar'];
  const TOPE_NOTAS = 500;
  const conId = (x) => (typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) ? x.id : nuevoId());
  const esFecha = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  const REPETICIONES = [['', 'No se repite'], ['dia', 'Todos los días'], ['laboral', 'De lunes a viernes'], ['semana', 'Cada semana'],
    ['quincena', 'Cada 2 semanas'], ['mes', 'Cada mes'], ['ano', 'Cada año']];
  // ¿El evento cae en ese día? Las fechas AAAA-MM-DD se comparan como texto.
  function ocurre(evento, clave) {
    const { fecha, repite, hasta, excepto } = evento;
    if (!repite) return fecha === clave;
    if (clave < fecha || (hasta && clave > hasta) || excepto?.includes(clave)) return false;
    const [a, m, d] = clave.split('-').map(Number);
    const [a0, m0, d0] = fecha.split('-').map(Number);
    if (repite === 'dia') return true;
    const dia = Date.UTC(a, m - 1, d);
    if (repite === 'laboral') return ![0, 6].includes(new Date(dia).getUTCDay());
    const pasaron = Math.round((dia - Date.UTC(a0, m0 - 1, d0)) / 86400000);
    if (repite === 'semana') return pasaron % 7 === 0;
    if (repite === 'quincena') return pasaron % 14 === 0;
    // Si el mes no tiene ese día (31, o 29 de febrero), cae en el último.
    const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
    return d === Math.min(d0, ultimo) && (repite === 'mes' || m === m0);
  }
  function limpiarRepeticion(e) {
    if (!e.repite || !REPETICIONES.some(([r]) => r === e.repite)) return {};
    return {
      repite: e.repite, hasta: esFecha(e.hasta) && e.hasta >= e.fecha ? e.hasta : '',
      excepto: Array.isArray(e.excepto) ? e.excepto.filter(esFecha).slice(0, 1000) : [],
    };
  }
  function limpiarEventos(origen) {
    if (!Array.isArray(origen)) return [];
    return origen.filter((e) => esObjeto(e) && typeof e.texto === 'string' && e.texto.trim() && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha))
      .map((e) => ({ id: conId(e), texto: e.texto.trim().slice(0, 100), fecha: e.fecha, hora: /^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora) ? e.hora : '', ...limpiarRepeticion(e) }));
  }
  function limpiarNotas(origen, materias) {
    if (!Array.isArray(origen)) return [];
    const texto = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    return origen.filter(esObjeto).slice(0, TOPE_NOTAS).map((n) => ({
      id: conId(n), titulo: texto(n.titulo, 100), texto: texto(n.texto, 10000),
      color: COLORES_NOTA.includes(n.color) ? n.color : 'violeta', fijada: n.fijada === true,
      materia: materias.some((m) => m.id === n.materia) ? n.materia : '',
      editada: n.editada > 0 && n.editada < 8e15 ? Math.round(n.editada) : Date.now(),
    })).filter((n) => n.titulo.trim() || n.texto.trim());
  }

  const AREAS = [['cuerpo', 'Cuerpo'], ['mente', 'Mente'], ['plata', 'Plata'], ['amor', 'Amor'],
    ['familia', 'Familia'], ['trabajo', 'Trabajo'], ['crecimiento', 'Crecimiento'], ['diversion', 'Diversión']];
  const TOPE_METAS = 30;
  const esArea = (a) => AREAS.some(([clave]) => clave === a);
  // Un área sin valorar simplemente no aparece.
  function limpiarRueda(origen) {
    const x = esObjeto(origen) ? origen : {};
    return Object.fromEntries(AREAS.map(([a]) => [a, x[a]]).filter(([, v]) => Number.isInteger(v) && v >= 1 && v <= 10));
  }
  // Una copia de la rueda por mes: { 'AAAA-MM': { cuerpo: 7, … } }
  function limpiarHistoria(origen) {
    if (!esObjeto(origen)) return {};
    return Object.fromEntries(Object.entries(origen).filter(([mes]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes))
      .map(([mes, r]) => [mes, limpiarRueda(r)]).filter(([, r]) => Object.keys(r).length));
  }
  // Con pasos, el avance sale de los que ya están hechos.
  const avanceDe = (pasos) => Math.round((100 * pasos.filter((p) => p.hecho).length) / pasos.length);
  function limpiarPasos(origen) {
    if (!Array.isArray(origen)) return [];
    return origen.filter((p) => esObjeto(p) && typeof p.texto === 'string' && p.texto.trim()).slice(0, 20)
      .map((p) => ({ texto: p.texto.trim().slice(0, 100), hecho: p.hecho === true }));
  }
  function limpiarMetasAno(origen) {
    if (!Array.isArray(origen)) return [];
    const usados = new Set();
    return origen.filter((m) => esObjeto(m) && typeof m.texto === 'string' && m.texto.trim()).slice(0, TOPE_METAS).map((m) => {
      let id = conId(m);
      if (usados.has(id)) id = nuevoId();
      usados.add(id);
      const pasos = limpiarPasos(m.pasos);
      return {
        id, texto: m.texto.trim().slice(0, 120), area: esArea(m.area) ? m.area : '', fecha: esFecha(m.fecha) ? m.fecha : '', pasos,
        avance: pasos.length ? avanceDe(pasos) : typeof m.avance === 'number' && m.avance >= 0 && m.avance <= 100 ? Math.round(m.avance / 10) * 10 : 0,
      };
    });
  }
  // Siempre diez puestos, aunque estén vacíos.
  function limpiarTop10(origen) {
    const x = Array.isArray(origen) ? origen : [];
    return Array.from({ length: 10 }, (_, i) => {
      const texto = typeof x[i]?.texto === 'string' ? x[i].texto.slice(0, 100) : '';
      return { texto, hecha: Boolean(texto.trim()) && x[i].hecha === true };
    });
  }

  /* ---------- Universidad ---------- */
  const COLORES_MATERIA = ['violeta', 'azul', 'rosa', 'verde', 'ambar', 'turquesa'];
  const TIPOS_ENTREGA = [['tarea', 'Tarea'], ['foro', 'Foro'], ['cuestionario', 'Cuestionario'], ['examen', 'Examen'], ['proyecto', 'Proyecto'], ['otro', 'Otro']];
  const TOPE_MATERIAS = 20;
  const TOPE_ENTREGAS = 500;
  const TOPE_CLASES = 10;
  const esHora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
  // Solo acepta páginas web (http o https). Devuelve '' si no es un enlace válido.
  function limpiarEnlace(v) {
    const texto = typeof v === 'string' ? v.trim().slice(0, 1000) : '';
    if (!texto || /\s/.test(texto)) return '';
    try {
      const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(texto) ? texto : `https://${texto}`);
      return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : '';
    } catch { return ''; }
  }
  const enRango = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  const TOPE_TEMAS = 60;
  const TOPE_TARJETAS = 1000;
  // Plan de estudio de una entrega, o null si no tiene.
  function limpiarPlan(p) {
    if (!esObjeto(p) || !Array.isArray(p.temas)) return null;
    const temas = p.temas.filter((t) => esObjeto(t) && typeof t.texto === 'string' && t.texto.trim() && esFecha(t.fecha)).slice(0, TOPE_TEMAS)
      .map((t) => ({ texto: t.texto.trim().slice(0, 120), hecho: t.hecho === true, fecha: t.fecha }));
    const dias = Array.isArray(p.dias) ? [1, 2, 3, 4, 5, 6, 7].filter((d) => p.dias.includes(d)) : [];
    return temas.length ? { temas, dias: dias.length ? dias : [1, 2, 3, 4, 5, 6, 7] } : null;
  }
  const TOPE_MODULOS = 99;
  function limpiarModulos(m) {
    const modulos = Number.isInteger(m.modulos) && enRango(m.modulos, 1, TOPE_MODULOS) ? m.modulos : 0;
    return { modulos, vistos: Number.isInteger(m.vistos) && enRango(m.vistos, 0, modulos) ? m.vistos : 0 };
  }
  // Cómo califica la universidad. `revisada` indica que la persona ya la confirmó.
  function limpiarEscala(e) {
    const sirve = esObjeto(e) && enRango(e.minima, 0, 1000) && enRango(e.maxima, 0, 1000) && e.minima < e.maxima && e.paso > e.minima && enRango(e.paso, 0, e.maxima);
    return sirve ? { minima: e.minima, maxima: e.maxima, paso: e.paso, redondeo: e.redondeo === 0.5 ? 0.5 : 0, revisada: e.revisada === true }
      : { minima: 0, maxima: 100, paso: 70, redondeo: 0, revisada: false };
  }
  const limpiarClases = (clases) => (Array.isArray(clases) ? clases : []).filter((k) => esObjeto(k) && Number.isInteger(k.dia) && k.dia >= 1 && k.dia <= 7 && esHora(k.desde))
    .slice(0, TOPE_CLASES).map((k) => ({ dia: k.dia, desde: k.desde, hasta: esHora(k.hasta) && k.hasta > k.desde ? k.hasta : '' }));
  // Plan de estudios, o null si no se ha cargado ninguno.
  const TOPE_CURSOS = 150;
  function limpiarCarrera(x) {
    if (!esObjeto(x) || !Array.isArray(x.cursos)) return null;
    const texto = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const usados = new Set();
    const cursos = x.cursos.filter((c) => esObjeto(c) && texto(c.nombre, 100)).slice(0, TOPE_CURSOS).map((c) => {
      let id = conId(c);
      if (usados.has(id)) id = nuevoId();
      usados.add(id);
      const aprobado = c.aprobado === true;
      return {
        id, nombre: texto(c.nombre, 100), codigo: texto(c.codigo, 12), creditos: enRango(c.creditos, 0, 30) ? c.creditos : 0, bloque: texto(c.bloque, 20),
        requisitos: Array.isArray(c.requisitos) ? c.requisitos : [], aprobado, nota: aprobado && enRango(c.nota, 0, 1000) ? c.nota : null,
        elegido: !aprobado && c.elegido === true, clases: limpiarClases(c.clases),
      };
    });
    for (const c of cursos) c.requisitos = [...new Set(c.requisitos)].filter((r) => r !== c.id && usados.has(r));
    const matriculas = (Array.isArray(x.matriculas) ? x.matriculas : []).filter((m) => esObjeto(m) && esFecha(m.inicio) && esFecha(m.fin) && m.fin >= m.inicio).slice(0, 12)
      .map((m) => ({ nombre: texto(m.nombre, 60) || 'próximo periodo', inicio: m.inicio, fin: m.fin, dia: esFecha(m.dia) && m.dia >= m.inicio && m.dia <= m.fin ? m.dia : '', detalle: texto(m.detalle, 300) }));
    const monto = (v) => (enRango(v, 0, 1e8) ? v : 0);
    return { nombre: texto(x.nombre, 80), periodo: ['cuatrimestre', 'semestre', 'trimestre'].includes(x.periodo) ? x.periodo : 'cuatrimestre', costo: monto(x.costo), otros: monto(x.otros), cursos, matriculas };
  }
  function limpiarUniversidad(origen) {
    const x = esObjeto(origen) ? origen : {};
    const carrera = limpiarCarrera(x.carrera);
    const texto = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const usados = new Set();
    const idLibre = (y) => {
      let id = conId(y);
      if (usados.has(id)) id = nuevoId();
      usados.add(id);
      return id;
    };
    const materias = (Array.isArray(x.materias) ? x.materias : []).filter((m) => esObjeto(m) && texto(m.nombre, 80)).slice(0, TOPE_MATERIAS).map((m) => ({
      id: idLibre(m), nombre: texto(m.nombre, 80), profesor: texto(m.profesor, 80), enlace: limpiarEnlace(m.enlace), vivo: limpiarEnlace(m.vivo),
      color: COLORES_MATERIA.includes(m.color) ? m.color : COLORES_MATERIA[0],
      clases: limpiarClases(m.clases), curso: carrera?.cursos.some((k) => k.id === m.curso) ? m.curso : '',
      inicio: esFecha(m.inicio) ? m.inicio : '', fin: esFecha(m.fin) ? m.fin : '', ...limpiarModulos(m),
    }));
    const entregas = (Array.isArray(x.entregas) ? x.entregas : []).filter((e) => esObjeto(e) && texto(e.titulo, 120) && (esFecha(e.fecha) || e.fecha === '')).slice(0, TOPE_ENTREGAS).map((e) => ({
      id: idLibre(e), titulo: texto(e.titulo, 120), materia: materias.some((m) => m.id === e.materia) ? e.materia : '',
      tipo: TIPOS_ENTREGA.some(([t]) => t === e.tipo) ? e.tipo : 'otro', fecha: e.fecha, hora: esHora(e.hora) ? e.hora : '',
      enlace: limpiarEnlace(e.enlace), hecha: e.hecha === true,
      peso: enRango(e.peso, 0, 100) && e.peso > 0 ? e.peso : null, nota: enRango(e.nota, 0, 1000) ? e.nota : null,
      plan: esFecha(e.fecha) ? limpiarPlan(e.plan) : null,
    }));
    const tarjetas = (Array.isArray(x.tarjetas) ? x.tarjetas : [])
      .filter((t) => esObjeto(t) && texto(t.frente, 300) && texto(t.dorso, 600) && materias.some((m) => m.id === t.materia)).slice(0, TOPE_TARJETAS).map((t) => ({
        id: idLibre(t), materia: t.materia, frente: texto(t.frente, 300), dorso: texto(t.dorso, 600),
        caja: Number.isInteger(t.caja) && enRango(t.caja, 0, 5) ? t.caja : 0, toca: esFecha(t.toca) ? t.toca : '2000-01-01',
      }));
    return { campus: limpiarEnlace(x.campus), escala: limpiarEscala(x.escala), materias, entregas, tarjetas, carrera };
  }

  // Tarjetas de Hoy, en su orden original.
  const TARJETAS = [['tudia', 'Tu día'], ['universidad', 'Próximas entregas'], ['energia', 'Energía'], ['sueno', 'Sueño'], ['agua', 'Agua'], ['ejercicio', 'Ejercicio'], ['foco', 'Foco'],
    ['rutina', 'Rutina de ejercicio'], ['lectura', 'Lectura'], ['tareas', 'Tareas rápidas'], ['gente', 'Gente que quiero'], ['mente', 'Mente tranquila'],
    ['proyectos', 'Proyectos'], ['rachas', 'Rachas'], ['medallas', 'Medallas']];
  function limpiarTarjetas(origen) {
    const ids = TARJETAS.map(([id]) => id);
    const lista = [];
    for (const t of Array.isArray(origen) ? origen : []) {
      if (esObjeto(t) && ids.includes(t.id) && !lista.some((x) => x.id === t.id)) lista.push({ id: t.id, ver: t.ver !== false });
    }
    // Una tarjeta nueva aparece detrás de la que la precede en el orden original.
    ids.forEach((id, i) => {
      if (!lista.some((x) => x.id === id)) lista.splice(lista.findIndex((x) => x.id === ids[i - 1]) + 1, 0, { id, ver: true });
    });
    return lista;
  }

  function limpiarRutina(origen) {
    if (!Array.isArray(origen)) return RUTINA_INICIAL.map((r) => ({ ...r }));
    const usados = new Set();
    return origen.filter((r) => esObjeto(r) && typeof r.texto === 'string' && r.texto.trim()).slice(0, 12).map((r) => {
      const id = typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) && !usados.has(r.id) ? r.id : nuevoId();
      usados.add(id);
      return { id, texto: r.texto.trim().slice(0, 40), hora: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora) ? r.hora : '08:00' };
    });
  }

  // Completa lo que falte y corrige valores imposibles.
  function normalizar(origen) {
    const x = esObjeto(origen) ? origen : {};
    const perfil = esObjeto(x.perfil) ? x.perfil : {};
    const metasOrigen = esObjeto(x.metas) ? x.metas : {};
    const metas = {};
    for (const m of Object.keys(METAS)) metas[m] = ajustar(m, metasOrigen[m]);
    metas.suenoMax = Math.max(metas.suenoMin, metas.suenoMax);
    const rueda = limpiarRueda(x.rueda);
    const ruedaHistoria = limpiarHistoria(x.ruedaHistoria);
    const universidad = limpiarUniversidad(x.universidad);
    // Una rueda de antes de que existiera el historial cuenta como la de este mes.
    if (Object.keys(rueda).length && !Object.keys(ruedaHistoria).length) {
      const hoy = new Date();
      ruedaHistoria[`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`] = { ...rueda };
    }
    return {
      ...x,
      version: VERSION,
      perfil: {
        ...perfil,
        nombre: typeof perfil.nombre === 'string' ? perfil.nombre.trim().slice(0, 40) : '',
        bienvenida: perfil.bienvenida === true,
      },
      metas,
      rutina: limpiarRutina(x.rutina),
      listas: limpiarListas(x.listas),
      eventos: limpiarEventos(x.eventos),
      notas: limpiarNotas(x.notas, universidad.materias),
      rueda,
      ruedaHistoria,
      metasAno: limpiarMetasAno(x.metasAno),
      top10: limpiarTop10(x.top10),
      tarjetas: limpiarTarjetas(x.tarjetas),
      universidad,
      dias: limpiarDias(x.dias),
    };
  }

  let aviso = '';

  function leer() {
    let texto = null;
    try {
      texto = localStorage.getItem(CLAVE);
      return normalizar(texto ? JSON.parse(texto) : null);
    } catch {
      // Si los datos no se pueden leer, se aparta una copia antes de seguir.
      try { if (texto) localStorage.setItem(CLAVE_DANADA, texto); } catch { /* sin espacio */ }
      aviso = 'No se pudieron leer tus datos. Importa tu último respaldo.';
      return normalizar(null);
    }
  }

  let estado = leer();
  let vista = null; // día pasado que se está viendo en Hoy, o null si es hoy

  function escribir(nuevo) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(nuevo));
      return true;
    } catch {
      return false;
    }
  }

  return {
    METAS,
    get estado() { return estado; },
    get aviso() { return aviso; },
    ajustar,
    nuevoId,
    TOPES_LISTA,
    TOPE_NOTAS,
    AREAS,
    TOPE_METAS,
    TARJETAS,
    REPETICIONES,
    ocurre,
    avanceDe,
    COLORES_MATERIA,
    TIPOS_ENTREGA,
    TOPE_MATERIAS,
    TOPE_ENTREGAS,
    TOPE_CLASES,
    TOPE_MODULOS,
    TOPE_TEMAS,
    TOPE_TARJETAS,
    TOPE_CURSOS,
    COLORES_NOTA,
    limpiarEnlace,
    recargar() { estado = leer(); },

    // Aplica un cambio y lo guarda. Devuelve false si el navegador no dejó guardar.
    cambiar(fn) {
      fn(estado);
      return escribir(estado);
    },

    exportar() {
      return JSON.stringify({ app: 'mi-2027', version: VERSION, exportado: new Date().toISOString(), datos: estado }, null, 2);
    },

    // Revisa un respaldo sin aplicarlo todavía.
    revisar(texto) {
      let x = null;
      try { x = JSON.parse(texto); } catch { /* se rechaza abajo */ }
      if (!esObjeto(x) || x.app !== 'mi-2027' || !esObjeto(x.datos)) throw new Error('Ese archivo no es un respaldo de Mi 2027.');
      if (x.version > VERSION) throw new Error('Ese respaldo es de una versión más nueva de la app.');
      return { datos: normalizar(x.datos), exportado: x.exportado };
    },

    reemplazar(datos) {
      if (!escribir(datos)) return false;
      estado = datos;
      return true;
    },

    // Día al que pertenece un momento, según la hora en que empieza tu día.
    fechaDelDia(momento = new Date()) {
      const d = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
      if (momento.getHours() < estado.metas.inicioDia) d.setDate(d.getDate() - 1);
      return d;
    },

    claveHoy() { return this.clave(this.fechaDelDia()); },

    // El día que se ve en Hoy: hoy mismo, o uno pasado para corregirlo.
    claveVista() { return vista !== null && vista < this.claveHoy() ? vista : this.claveHoy(); },
    fechaVista() {
      const [a, m, d] = this.claveVista().split('-').map(Number);
      return new Date(a, m - 1, d);
    },
    viendoHoy() { return this.claveVista() === this.claveHoy(); },
    verDia(clave) { vista = clave !== null && clave < this.claveHoy() ? clave : null; },

    // Eventos de un día, por hora. Los que no tienen hora van primero.
    eventosDe(clave) { return estado.eventos.filter((e) => ocurre(e, clave)).sort((a, b) => a.hora.localeCompare(b.hora)); },
    // Clases en vivo que caen en un día.
    clasesDe(clave) {
      const [a, m, d] = clave.split('-').map(Number);
      const dia = new Date(a, m - 1, d).getDay() || 7;
      return estado.universidad.materias.filter((x) => (!x.inicio || clave >= x.inicio) && (!x.fin || clave <= x.fin))
        .flatMap((x) => x.clases.filter((k) => k.dia === dia).map((k) => ({ materia: x, ...k })));
    },
    tarjetaVisible(id) { return estado.tarjetas.some((t) => t.id === id && t.ver); },

    // Registros de un día (vacío si no hay). Para cambiarlos se usa `cambiar`.
    dia(clave) { return estado.dias[clave] || {}; },

    // Los siete días, de lunes a domingo, de la semana de una fecha.
    semanaDe(f) {
      const desdeLunes = (f.getDay() + 6) % 7;
      return Array.from({ length: 7 }, (_, i) => new Date(f.getFullYear(), f.getMonth(), f.getDate() - desdeLunes + i));
    },

    // Días seguidos y récord de algo que se marca cada día (`campo`: rachas o habitos).
    // Hoy sin marcar todavía no corta la racha, y un día en modo mínimo tampoco.
    racha(campo, id) {
      const hoy = this.claveHoy();
      const primera = Object.keys(estado.dias).filter((c) => c >= '2020' && this.dia(c)[campo]?.[id] === true).sort()[0];
      if (!primera) return { actual: 0, record: 0 };
      const [a, m, d] = primera.split('-').map(Number);
      let actual = 0;
      let record = 0;
      for (let f = new Date(a, m - 1, d); this.clave(f) <= hoy; f = new Date(f.getFullYear(), f.getMonth(), f.getDate() + 1)) {
        const clave = this.clave(f);
        const dia = this.dia(clave);
        if (dia[campo]?.[id] === true) actual++;
        else if (clave !== hoy && dia.minimo !== true) actual = 0;
        record = Math.max(record, actual);
      }
      return { actual, record };
    },

    clave(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    },
  };
})();

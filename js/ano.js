/* Tu año en luces: un punto LED por día, que brilla más cuanto más cumpliste. */
window.Mi = window.Mi || {};

Mi.ano = (() => {
  const { datos, led, ui, animacion } = Mi;
  const { $, crear } = ui;
  const vista = $('[data-vista="semana"]');
  const mapa = $('#ano-mapa');
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const ANIMOS = ['muy mal', 'mal', 'regular', 'bien', 'muy bien'];
  const diaLargo = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const aFecha = (clave) => { const [a, m, d] = clave.split('-').map(Number); return new Date(a, m - 1, d); };
  const dos = (n) => String(n).padStart(2, '0');

  let abierto = false;
  let ano = datos.fechaDelDia().getFullYear();
  let medida = 'medallas';
  let elegido = null; // día tocado

  /* ---------- Cuánto brilla cada día: de 0 (apagado) a 5 ---------- */
  const porParte = (parte) => 1 + Math.floor(Math.min(1, parte) * 4);
  function medidas() {
    const { metas, listas } = datos.estado;
    const posibles = Mi.medallas.posibles();
    return [
      { id: 'medallas', nombre: 'Todas las medallas', nivel: (d) => (Mi.perfil.conDatos(d) ? porParte(posibles.length ? posibles.filter((m) => m.gana(d, metas)).length / posibles.length : 0) : 0) },
      { id: 'animo', nombre: 'Ánimo', nivel: (d) => d.animo || 0 },
      ...posibles.map((m) => (m.id === 'foco'
        ? { id: 'm-foco', nombre: 'Foco', nivel: (d) => (d.foco ? porParte(d.foco / metas.bloquesFoco) : 0) }
        : { id: `m-${m.id}`, nombre: m.nombre, unica: true, nivel: (d) => (m.gana(d, metas) ? 5 : 0) })),
      ...listas.habitos.map((h) => ({ id: `h-${h.id}`, nombre: h.texto, unica: true, nivel: (d) => (d.habitos?.[h.id] === true ? 5 : 0) })),
    ];
  }
  const entregasDe = (clave) => datos.estado.universidad.entregas.filter((e) => e.fecha === clave && !e.hecha);

  /* ---------- El tablero ---------- */
  function limites() {
    const actual = datos.fechaDelDia().getFullYear();
    const conDatos = Object.keys(datos.estado.dias).map((k) => Number(k.slice(0, 4)));
    return [Math.min(actual, ...conDatos), actual + 1];
  }

  function pintar() {
    vista.classList.toggle('viendo-ano', abierto);
    $('#t-semana').textContent = abierto ? 'Mi año' : 'Mi semana';
    for (const b of document.querySelectorAll('[data-modo]')) b.setAttribute('aria-pressed', (b.dataset.modo === 'ano') === abierto);
    if (!abierto) return;

    const [minimo, maximo] = limites();
    ano = Math.min(maximo, Math.max(minimo, ano));
    $('#ano-numero').textContent = ano;
    $('#ano-antes').disabled = ano <= minimo;
    $('#ano-despues').disabled = ano >= maximo;

    const todas = medidas();
    const m = todas.find((x) => x.id === medida) || todas[0];
    medida = m.id;
    if (document.activeElement !== $('#ano-medida')) {
      $('#ano-medida').replaceChildren(...todas.map((x) => crear('option', { value: x.id }, x.nombre)));
      $('#ano-medida').value = medida;
    }
    $('#ano-escala').hidden = Boolean(m.unica);

    const hoy = datos.claveHoy();
    // Lo que tiene fecha propia se marca en los días que vienen.
    const conAlgo = new Set([...datos.estado.eventos.filter((e) => !e.repite), ...datos.estado.universidad.entregas.filter((e) => !e.hecha), ...Mi.carrera.fechas()].map((e) => e.fecha));
    let encendidos = 0;
    let completos = 0;
    let seguidos = 0;
    let mejor = 0;
    const numeros = crear('div', { class: 'ano-mes ano-dias', 'aria-hidden': 'true' }, crear('span', {}));
    for (let d = 1; d <= 31; d++) numeros.append(crear('span', {}, d === 1 || d % 5 === 0 ? String(d) : ''));
    const filas = MESES.map((nombre, i) => {
      const fila = crear('div', { class: 'ano-mes' }, crear('span', { class: 'ano-nombre' }, nombre.slice(0, 3)));
      const cuantos = new Date(ano, i + 1, 0).getDate();
      for (let d = 1; d <= cuantos; d++) {
        const clave = `${ano}-${dos(i + 1)}-${dos(d)}`;
        const futuro = clave > hoy;
        const nivel = futuro ? 0 : m.nivel(datos.dia(clave));
        if (nivel) { encendidos++; mejor = Math.max(mejor, ++seguidos); } else if (!futuro && clave !== hoy) seguidos = 0;
        if (nivel === 5) completos++;
        const clases = [nivel && `n${nivel}`, futuro && 'futuro', futuro && conAlgo.has(clave) && 'con-algo', clave === hoy && 'es-hoy', clave === elegido && 'elegido'].filter(Boolean);
        fila.append(crear('i', { 'data-clave': clave, class: clases.join(' ') }));
      }
      return fila;
    });
    mapa.replaceChildren(numeros, ...filas);

    const cifra = (caja, n) => led.pintar($(caja), String(n));
    cifra('#ano-encendidos', encendidos);
    cifra('#ano-completos', completos);
    cifra('#ano-seguidos', mejor);
    $('#ano-caja-completos').hidden = Boolean(m.unica);
    mapa.setAttribute('aria-label', `${m.nombre} en ${ano}: ${encendidos} días encendidos. Usa las flechas para recorrerlo: izquierda y derecha cambian de día; arriba y abajo, de mes.`);
    pintarDetalle();
  }

  // Las filas se encienden una tras otra.
  function encender() {
    if (!animacion.activa) return;
    [...mapa.children].forEach((e, i) => e.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }],
      { duration: 380, delay: i * 38, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'backwards' }));
  }

  /* ---------- El día elegido ---------- */
  function textoDe(clave) {
    if (clave > datos.claveHoy()) {
      const cosas = [...datos.eventosDe(clave).map((e) => `${e.texto}${e.hora ? ` ${e.hora}` : ''}`), ...entregasDe(clave).map((e) => e.titulo), ...Mi.carrera.fechas().filter((f) => f.fecha === clave).map((f) => f.texto)];
      return cosas.length ? `${cosas.slice(0, 3).join(' · ')}${cosas.length > 3 ? ` y ${cosas.length - 3} más` : ''}` : 'Todavía no tienes nada ese día.';
    }
    const d = datos.dia(clave);
    if (!Mi.perfil.conDatos(d)) return 'Sin nada anotado.';
    const posibles = Mi.medallas.posibles();
    const { habitos } = datos.estado.listas;
    const hechos = habitos.filter((h) => d.habitos?.[h.id] === true).length;
    return [
      posibles.length && `${posibles.filter((m) => m.gana(d, datos.estado.metas)).length} de ${posibles.length} medallas`,
      d.animo && `Ánimo: ${ANIMOS[d.animo - 1]}`, d.sueno !== undefined && `Sueño: ${ui.numero(d.sueno)} h`, hechos && `${hechos} de ${habitos.length} hábitos`,
    ].filter(Boolean).join(' · ');
  }
  function pintarDetalle() {
    const vale = elegido?.startsWith(`${ano}-`);
    $('#ano-detalle').hidden = !vale;
    $('#ano-ayuda').hidden = vale;
    if (!vale) return;
    $('#ano-dia').textContent = diaLargo.format(aFecha(elegido)).replace(',', '');
    $('#ano-texto').textContent = textoDe(elegido);
    $('#ano-abrir').hidden = elegido > datos.claveHoy();
  }
  function elegir(clave) {
    mapa.querySelector('.elegido')?.classList.remove('elegido');
    elegido = clave;
    mapa.querySelector(`[data-clave="${clave}"]`)?.classList.add('elegido');
    pintarDetalle();
  }
  mapa.addEventListener('click', (ev) => {
    const { clave } = ev.target.dataset;
    if (!clave) return;
    elegir(clave === elegido ? null : clave); // tocarlo otra vez cierra el recuadro
    animacion.vibrar(8);
  });
  mapa.addEventListener('keydown', (ev) => {
    const salto = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[ev.key];
    if (!salto) return;
    ev.preventDefault();
    const hoy = datos.claveHoy();
    if (!elegido?.startsWith(`${ano}-`)) { elegir(hoy.startsWith(`${ano}-`) ? hoy : `${ano}-01-01`); return; }
    const f = aFecha(elegido);
    const ultimo = new Date(ano, f.getMonth() + salto[0] + 1, 0).getDate();
    const nuevo = new Date(ano, f.getMonth() + salto[0], Math.min(f.getDate(), ultimo) + salto[1]);
    if (nuevo.getFullYear() === ano) elegir(datos.clave(nuevo));
  });
  $('#ano-abrir').addEventListener('click', () => { datos.verDia(elegido); location.hash = '#hoy'; });
  $('#ano-semana').addEventListener('click', () => {
    abierto = false;
    Mi.semana.irA(elegido);
    $('#t-semana').focus({ preventScroll: true });
    scrollTo(0, 0);
  });

  /* ---------- Controles ---------- */
  for (const b of document.querySelectorAll('[data-modo]')) {
    b.addEventListener('click', () => {
      abierto = b.dataset.modo === 'ano';
      if (abierto) pintar(); else Mi.semana.pintar();
      if (abierto) encender();
    });
  }
  const mover = (n) => { ano += n; pintar(); encender(); };
  $('#ano-antes').addEventListener('click', () => mover(-1));
  $('#ano-despues').addEventListener('click', () => mover(1));
  $('#ano-medida').addEventListener('change', (ev) => { medida = ev.target.value; pintar(); encender(); });

  return { pintar, get abierto() { return abierto; } };
})();

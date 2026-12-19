/* Menú: la luz que se desliza entre secciones, el avance de cada una y el arrastre con el dedo. */
window.Mi = window.Mi || {};

Mi.menu = (() => {
  const { datos, led, ui, animacion } = Mi;
  const { $, $$ } = ui;
  const lista = $('.menu ul');
  const gota = $('#gota');
  const enlaces = $$('.menu a');
  const abajo = matchMedia('(max-width: 860px)'); // el menú está en la parte de abajo
  const seccionDe = (a) => a.hash.slice(1);

  led.pintar($('#marca-led'), '2027', '');

  /* ---------- La luz ---------- */
  let actual = null;
  const sitioDe = (a) => ({ left: a.offsetLeft, top: a.offsetTop, width: a.offsetWidth, height: a.offsetHeight });
  const enPixeles = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, `${v}px`]));

  function mover(a, conAnimacion = true, hasta = sitioDe(a), desde = sitioDe(gota)) {
    if (!hasta.width) return;
    gota.getAnimations().forEach((x) => x.cancel());
    Object.assign(gota.style, enPixeles(hasta));
    gota.hidden = false;
    if (!conAnimacion || !animacion.activa || !desde.width) return;
    // Se estira hasta tocar los dos sitios y luego se recoge en el nuevo, con un pequeño rebote.
    const left = Math.min(desde.left, hasta.left);
    const top = Math.min(desde.top, hasta.top);
    const ancho = Math.max(desde.left + desde.width, hasta.left + hasta.width) - left;
    const alto = Math.max(desde.top + desde.height, hasta.top + hasta.height) - top;
    const encajar = (x, y, w, h) => `translate(${x - hasta.left}px, ${y - hasta.top}px) scale(${w / hasta.width}, ${h / hasta.height})`;
    gota.animate([
      { transform: encajar(desde.left, desde.top, desde.width, desde.height), easing: 'cubic-bezier(.4, 0, .6, 1)' },
      { transform: encajar(left, top, ancho, alto), offset: 0.38, easing: 'cubic-bezier(.3, 1.5, .5, 1)' },
      { transform: 'none' },
    ], { duration: 460 });
  }

  // Marca la sección abierta. Devuelve hacia dónde se movió: 1, −1 o 0.
  function elegir(seccion) {
    const nuevo = enlaces.find((a) => seccionDe(a) === seccion);
    const medidas = [sitioDe(nuevo), sitioDe(gota)]; // antes de tocar nada, para no calcular la página dos veces
    const sentido = actual ? Math.sign(enlaces.indexOf(nuevo) - enlaces.indexOf(actual)) : 0;
    for (const a of enlaces) {
      if (a === nuevo) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    for (const e of [gota, $('.fondo')]) e.dataset.seccion = seccion;
    const primera = !actual;
    actual = nuevo;
    mover(nuevo, !primera, ...medidas);
    return sentido;
  }
  new ResizeObserver(() => { if (actual && !arrastre) mover(actual, false); }).observe(lista);

  /* ---------- Arrastrar por la barra de abajo ---------- */
  let arrastre = null;
  let recienArrastrado = false;
  const masCercano = (x) => enlaces.reduce((mejor, a) => {
    const r = a.getBoundingClientRect();
    const d = Math.abs(r.left + r.width / 2 - x);
    return d < mejor.d ? { a, d } : mejor;
  }, { a: null, d: Infinity }).a;

  lista.addEventListener('pointerdown', (ev) => {
    recienArrastrado = false;
    if (!abajo.matches || ev.button !== 0) return;
    arrastre = { id: ev.pointerId, inicio: ev.clientX, sobre: null };
  });
  lista.addEventListener('pointermove', (ev) => {
    if (arrastre?.id !== ev.pointerId) return;
    if (!arrastre.sobre) {
      if (Math.abs(ev.clientX - arrastre.inicio) < 10) return; // todavía es un toque
      lista.setPointerCapture(ev.pointerId);
      lista.classList.add('arrastrando');
      gota.getAnimations().forEach((x) => x.cancel());
    }
    const caja = lista.getBoundingClientRect();
    const x = Math.min(caja.width - gota.offsetWidth, Math.max(0, ev.clientX - caja.left - gota.offsetWidth / 2));
    gota.style.left = `${x}px`;
    for (const a of enlaces) {
      const r = a.getBoundingClientRect();
      const cerca = Math.max(0, 1 - Math.abs(r.left + r.width / 2 - ev.clientX) / (r.width * 1.6));
      a.style.setProperty('--cerca', cerca.toFixed(2));
    }
    const sobre = masCercano(ev.clientX);
    if (sobre === arrastre.sobre) return;
    arrastre.sobre?.classList.remove('sobre');
    sobre.classList.add('sobre');
    if (arrastre.sobre) animacion.vibrar(8);
    arrastre.sobre = sobre;
  });
  function soltar(ev) {
    if (arrastre?.id !== ev.pointerId) return;
    const { sobre } = arrastre;
    arrastre = null;
    if (!sobre) return;
    recienArrastrado = true;
    setTimeout(() => { recienArrastrado = false; }, 80);
    sobre.classList.remove('sobre');
    lista.classList.remove('arrastrando');
    for (const a of enlaces) a.style.removeProperty('--cerca');
    if (ev.type === 'pointerup' && sobre !== actual) location.hash = sobre.hash;
    else mover(actual);
  }
  lista.addEventListener('pointerup', soltar);
  lista.addEventListener('pointercancel', soltar);
  // Al soltar, el navegador también avisa un clic: ya se atendió.
  lista.addEventListener('click', (ev) => {
    if (recienArrastrado) { ev.preventDefault(); return; }
    // Tocar la sección abierta lleva arriba.
    if (ev.target.closest('a') === actual) {
      ev.preventDefault();
      scrollTo({ top: 0, behavior: animacion.activa ? 'smooth' : 'auto' });
    }
  });

  /* ---------- Avance de cada sección ---------- */
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  function resumen() {
    const hoy = datos.claveHoy();
    const dia = datos.dia(hoy);
    const { listas, notas, metasAno, metas, universidad, perfil } = datos.estado;
    const medallas = Mi.medallas.posibles();
    const ganadas = medallas.filter((m) => m.gana(dia, metas)).length;
    const pendientes = universidad.entregas.filter((e) => !e.hecha);
    const cosas = datos.eventosDe(hoy).length + datos.clasesDe(hoy).length + pendientes.filter((e) => e.fecha === hoy).length + Mi.plan.pendientesDe(hoy) + Mi.carrera.fechas().filter((x) => x.fecha === hoy).length;
    const repasar = Mi.repaso.paraHoy();
    const f = datos.fechaDelDia();
    const limite = datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + 3));
    const hechos = listas.habitos.filter((h) => dia.habitos?.[h.id] === true).length;
    const avance = metasAno.length ? Math.round(metasAno.reduce((s, m) => s + m.avance, 0) / metasAno.length) : 0;
    return {
      hoy: { texto: medallas.length ? `${ganadas} de ${medallas.length} medallas` : 'Tu día', parte: medallas.length ? ganadas / medallas.length : 0 },
      semana: { texto: cosas ? `${plural(cosas, 'cosa', 'cosas')} hoy` : 'Nada para hoy' },
      universidad: {
        texto: pendientes.length ? plural(pendientes.length, 'pendiente', 'pendientes') : Mi.carrera.avisoMenu() || (repasar ? `${plural(repasar, 'tarjeta', 'tarjetas')} hoy` : 'Al día'),
        aviso: pendientes.filter((e) => e.fecha && e.fecha <= limite).length, // vencidas o de los próximos 3 días
      },
      habitos: { texto: listas.habitos.length ? `${hechos} de ${listas.habitos.length} hoy` : 'Crea el primero', parte: listas.habitos.length ? hechos / listas.habitos.length : 0 },
      notas: { texto: notas.length ? plural(notas.length, 'nota', 'notas') : 'Escribe la primera' },
      metas: { texto: metasAno.length ? `${avance} % logrado` : 'Crea la primera', parte: avance / 100 },
      perfil: { texto: 'Metas diarias y ajustes', inicial: [...perfil.nombre][0]?.toLocaleUpperCase('es') || '' },
    };
  }

  function pintar() {
    const r = resumen();
    for (const a of enlaces) {
      const { texto, parte = 0, aviso = 0, inicial } = r[seccionDe(a)];
      a.querySelector('.menu-dato').textContent = texto;
      a.style.setProperty('--parte', parte);
      const globo = a.querySelector('.menu-aviso');
      if (globo) {
        globo.hidden = !aviso;
        if (globo.textContent !== String(aviso)) globo.textContent = aviso > 9 ? '9+' : aviso;
      }
      if (inicial !== undefined) {
        $('#menu-inicial').textContent = inicial;
        a.classList.toggle('con-inicial', Boolean(inicial));
      }
      a.setAttribute('aria-label', `${a.dataset.nombre}. ${texto}${aviso ? `. ${aviso} por vencer o ${aviso === 1 ? 'vencida' : 'vencidas'}` : ''}`);
    }
  }
  // Varias cosas cambian a la vez: se dibuja una sola.
  let pedido = false;
  function actualizar() {
    if (pedido) return;
    pedido = true;
    queueMicrotask(() => { pedido = false; pintar(); });
  }

  return { elegir, actualizar };
})();

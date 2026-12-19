/* Movimiento: chispas al marcar, celebraciones, luz que sigue al dedo y entrada de las pantallas. */
window.Mi = window.Mi || {};

Mi.animacion = (() => {
  const { $, crear } = Mi.ui;
  const CLAVE = 'mi2027:animaciones'; // es de este aparato
  const raiz = document.documentElement;

  /* ---------- Encendido o apagado ---------- */
  let activa = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const v = localStorage.getItem(CLAVE);
    if (v === 'si' || v === 'no') activa = v === 'si';
  } catch { /* se usa lo que pida el equipo */ }
  const aplicar = () => { raiz.dataset.animado = activa ? 'si' : 'no'; };
  aplicar();
  $('#animaciones').checked = activa;
  $('#animaciones').addEventListener('change', (ev) => {
    activa = ev.target.checked;
    try { localStorage.setItem(CLAVE, activa ? 'si' : 'no'); } catch { /* vale solo por ahora */ }
    aplicar();
    if (activa) chispas(centroDe(ev.target), 16);
  });

  const vibrar = (ms) => { if (activa && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };

  /* ---------- Chispas ---------- */
  const COLORES = ['#ffa8cf', '#dcaeff', '#aebfff', '#8fdcf5', '#ffc36b'];
  const azar = (a, b) => a + Math.random() * (b - a);
  const centroDe = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // Una ventana abierta tapa todo lo demás, así que las chispas van dentro de ella.
  const capa = () => [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;

  function lanzar({ x, y }, cuantas, { fuerza = 60, caida = 26, dura = 620, angulo = 0, apertura = Math.PI * 2, colores = COLORES } = {}) {
    const caja = crear('div', { class: 'chispas', 'aria-hidden': 'true' });
    const finales = [];
    for (let i = 0; i < cuantas; i++) {
      const punto = crear('i');
      const a = angulo + (i / cuantas - 0.5) * apertura + azar(-0.2, 0.2);
      const d = azar(fuerza * 0.45, fuerza);
      const [dx, dy] = [Math.cos(a) * d, Math.sin(a) * d];
      const tamano = azar(5, 9);
      punto.style.cssText = `left:${x}px;top:${y}px;width:${tamano}px;height:${tamano}px;color:${colores[i % colores.length]}`;
      caja.append(punto);
      finales.push([punto, dx, dy]);
    }
    capa().append(caja);
    const pasos = finales.map(([punto, dx, dy]) => punto.animate([
      { transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
      { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + caida}px)) scale(.2)`, opacity: 0 },
    ], { duration: azar(dura * 0.75, dura), easing: 'cubic-bezier(.1, .8, .3, 1)', fill: 'forwards' }).finished);
    Promise.allSettled(pasos).then(() => caja.remove());
  }
  function chispas(donde, cuantas = 12, opciones) {
    if (activa && !document.hidden) lanzar(donde, cuantas, opciones);
  }
  // Para lo importante: puntos LED desde las dos esquinas de abajo.
  function fiesta() {
    if (!activa || document.hidden) return;
    const opciones = { fuerza: Math.min(innerHeight * 0.85, 760), caida: 160, dura: 1900, apertura: 1.1 };
    lanzar({ x: 0, y: innerHeight }, 34, { ...opciones, angulo: -Math.PI / 3 });
    lanzar({ x: innerWidth, y: innerHeight }, 34, { ...opciones, angulo: -Math.PI * 2 / 3 });
    vibrar([30, 50, 30]);
  }

  // Al marcar algo se encienden chispas. Se mira antes de que la pantalla se vuelva a dibujar.
  let ultimo = { x: innerWidth / 2, y: innerHeight / 2 };
  document.addEventListener('change', (ev) => {
    if (ev.target.type !== 'checkbox' || !ev.target.checked || ev.target.id === 'animaciones') return;
    ultimo = centroDe(ev.target);
    chispas(ultimo);
    vibrar(12);
  }, true);
  const SE_MARCAN = '.cara, .ficha, .mes button, .semana button, .racha .boton';
  const SUMAN = '#rapido-abrir, #agua-vaso, #agua-botella, [data-paginas], #foco-mas, #pasos-500, #pasos-1000, .modulos button:last-of-type';
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('button');
    if (!b || b.disabled) return;
    const marca = b.matches(SE_MARCAN) && b.getAttribute('aria-pressed') === 'false';
    if (!marca && !b.matches(SUMAN)) return;
    ultimo = centroDe(b);
    chispas(ultimo, marca ? 14 : 9, { fuerza: Math.max(50, b.offsetWidth * 0.7) });
    vibrar(12);
  }, true);

  /* ---------- Luz LED que sigue al dedo o al ratón ---------- */
  // Salta de punto en punto: así los LED se ven fijos y solo cambia cuáles están encendidos.
  const PASO = 14;
  const halo = $('#halo');
  let apagar = null;
  let cuadro = 0;
  function seguir(ev) {
    if (!activa || cuadro) return;
    cuadro = requestAnimationFrame(() => {
      cuadro = 0;
      const ir = (v) => Math.round(v / PASO) * PASO;
      halo.style.transform = `translate(${ir(ev.clientX)}px, ${ir(ev.clientY)}px)`;
      halo.classList.add('visible');
      clearTimeout(apagar);
      apagar = setTimeout(() => halo.classList.remove('visible'), 900);
    });
  }
  addEventListener('pointermove', seguir, { passive: true });
  addEventListener('pointerdown', seguir, { passive: true });

  /* ---------- Entrada de una pantalla ---------- */
  // Las cajas llegan una tras otra desde el lado del que vienes. Solo se mueve lo que está a la vista.
  const GRUPOS = '.tablero, .agenda, .notas, .materias, .metas-diarias, .metas-ano, .ajustes, .bloques-carrera, .columnas';
  const SUAVE = 'cubic-bezier(.22, .8, .3, 1)';
  function aLaVista(e) {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.top < innerHeight && r.bottom > 0;
  }
  // `sentido`: 1 si la sección está más adelante en el menú, −1 si está antes.
  function entrar(vista, sentido) {
    if (!activa) return;
    const cajas = [...vista.children].flatMap((e) => (e.matches(GRUPOS) ? [...e.children] : [e]))
      .filter((e) => !e.matches('.selector-dia') && aLaVista(e));
    const numeros = [...vista.querySelectorAll('.led')].filter(aLaVista).slice(0, 3);
    cajas.forEach((e, i) => e.animate(
      [{ opacity: 0, transform: `translate(${sentido * 34}px, 14px)` }, { opacity: 1, transform: 'none' }],
      { duration: 480, delay: Math.min(i, 7) * 45, easing: SUAVE, fill: 'backwards' },
    ));
    // Los números se encienden de izquierda a derecha.
    numeros.forEach((e) => e.animate(
      [{ clipPath: 'inset(-20% 100% -20% -10%)' }, { clipPath: 'inset(-20% -10% -20% -10%)' }],
      { duration: 480, delay: 160, easing: 'steps(7)', fill: 'backwards' },
    ));
  }

  return { chispas, fiesta, entrar, vibrar, premiar: () => chispas(ultimo, 30, { fuerza: 130, dura: 1000 }), get activa() { return activa; } };
})();

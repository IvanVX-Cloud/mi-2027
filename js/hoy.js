/* Tarjetas de la pantalla Hoy: agua, sueño y ánimo. */
window.Mi = window.Mi || {};

Mi.hoy = (() => {
  const { datos, led, ui } = Mi;
  const { $, $$, crear, numero, cambiarDia } = ui;

  const diaVisto = () => datos.dia(datos.claveVista());

  /* ---------- Agua ---------- */
  const TOPE_VASOS = 40;
  const sumarAgua = (dia) => (dia.agua || []).reduce((a, b) => a + b, 0);

  function pintarAgua() {
    const vasos = sumarAgua(diaVisto());
    const meta = datos.estado.metas.vasos;
    const lleno = Math.min(1, vasos / meta);
    // En el dibujo, 200 es el vaso vacío y 28 el vaso lleno.
    $('#nivel-agua').style.transform = `translateY(${vasos ? 190 - lleno * 162 : 206}px)`;
    led.pintar($('#led-agua'), String(vasos).padStart(2, ' '), `${vasos} vasos`);
    $('#agua-meta').textContent = `de ${meta} vasos`;
    $('#agua-litros').textContent = `${numero(vasos * 0.25)} L de ${numero(meta * 0.25)} L`;
    const faltan = meta - vasos;
    $('#agua-estado').textContent = faltan <= 0 ? '¡Meta de agua cumplida!'
      : vasos === 0 ? 'Empieza con un vaso.'
      : faltan === 1 ? 'Te falta 1 vaso.' : `Te faltan ${faltan} vasos.`;
    $('#agua-deshacer').disabled = vasos === 0;
    $('#agua-vaso').disabled = vasos + 1 > TOPE_VASOS;
    $('#agua-botella').disabled = vasos + 2 > TOPE_VASOS;
  }

  function beber(cantidad) {
    if (sumarAgua(diaVisto()) + cantidad > TOPE_VASOS) return false;
    cambiarDia((d) => { d.agua = [...(d.agua || []), cantidad]; });
    return true;
  }
  const deshacerAgua = () => cambiarDia((d) => { d.agua = (d.agua || []).slice(0, -1); });
  $('#agua-vaso').addEventListener('click', () => beber(1));
  $('#agua-botella').addEventListener('click', () => beber(2));
  $('#agua-deshacer').addEventListener('click', deshacerAgua);

  /* ---------- Sueño ---------- */
  const HORAS = 12; // una vuelta completa
  const dial = $('#dial');
  const anillo = $('#dial-toque');
  let arrastre = null; // valor mientras se mueve el dedo

  function pintarSueno() {
    const v = arrastre !== null ? arrastre : diaVisto().sueno;
    const hay = typeof v === 'number';
    const { suenoMin: min, suenoMax: max } = datos.estado.metas;
    const rango = min === max ? `${numero(min)} h` : `${numero(min)} a ${numero(max)} h`;

    $('#dial-meta').setAttribute('stroke-dasharray', `${Math.max(max - min, 0.15)} ${HORAS}`);
    $('#dial-meta').setAttribute('stroke-dashoffset', -min);
    const arco = $('#dial-arco');
    arco.style.strokeDasharray = `${hay ? v : 0} ${HORAS + 1}`;
    arco.style.opacity = hay && v > 0 ? 1 : 0;
    $('#dial-perilla').style.transform = `rotate(${(hay ? v : 0) * (360 / HORAS)}deg)`;
    dial.classList.toggle('moviendo', arrastre !== null);

    const texto = hay ? numero(v) : '--';
    led.pintar($('#led-sueno'), texto, hay ? `${texto} horas` : 'Sin registrar');
    dial.setAttribute('aria-valuenow', hay ? v : 0);
    dial.setAttribute('aria-valuetext', hay ? `${texto} horas` : 'Sin registrar');

    $('#sueno-estado').textContent = !hay ? `Gira el círculo. La línea exterior marca tu meta: ${rango}.`
      : v < min ? `${numero(min - v)} h menos que tu meta de ${rango}.`
      : v > max ? `${numero(v - max)} h más que tu meta de ${rango}.`
      : `¡Dentro de tu meta de ${rango}!`;
    $('#sueno-menos').disabled = hay && v <= 0;
    $('#sueno-mas').disabled = hay && v >= HORAS;
    $('#sueno-borrar').disabled = !hay;
  }

  function ponerSueno(v) {
    cambiarDia((d) => {
      if (v === null) delete d.sueno;
      else d.sueno = Math.min(HORAS, Math.max(0, v));
    });
  }
  // Si aún no hay registro, los botones parten desde el mínimo de la meta.
  function moverSueno(delta) {
    const v = diaVisto().sueno;
    ponerSueno(typeof v === 'number' ? v + delta : datos.estado.metas.suenoMin);
  }

  function valorEnPunto(ev) {
    const r = dial.getBoundingClientRect();
    const x = ev.clientX - (r.left + r.width / 2);
    const y = ev.clientY - (r.top + r.height / 2);
    const vuelta = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    return Math.round(vuelta * HORAS * 2) / 2;
  }
  // Con el dedo sobre el anillo la página no se desplaza; en el centro sí.
  anillo.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
  anillo.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    anillo.setPointerCapture(ev.pointerId);
    dial.focus({ preventScroll: true });
    arrastre = valorEnPunto(ev);
    pintarSueno();
  });
  anillo.addEventListener('pointermove', (ev) => {
    if (arrastre === null) return;
    let v = valorEnPunto(ev);
    // Al pasar por arriba no salta de 12 a 0: se queda en el extremo.
    if (Math.abs(v - arrastre) > HORAS / 2) v = arrastre > HORAS / 2 ? HORAS : 0;
    if (v !== arrastre) { arrastre = v; pintarSueno(); }
  });
  anillo.addEventListener('pointerup', () => {
    if (arrastre === null) return;
    const v = arrastre;
    arrastre = null;
    ponerSueno(v);
  });
  anillo.addEventListener('pointercancel', () => { arrastre = null; pintarSueno(); });

  dial.addEventListener('keydown', (ev) => {
    const teclas = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 1, PageDown: -1 };
    if (ev.key in teclas) moverSueno(teclas[ev.key]);
    else if (ev.key === 'Home') ponerSueno(0);
    else if (ev.key === 'End') ponerSueno(HORAS);
    else return;
    ev.preventDefault();
  });
  $('#sueno-menos').addEventListener('click', () => moverSueno(-0.5));
  $('#sueno-mas').addEventListener('click', () => moverSueno(0.5));
  $('#sueno-borrar').addEventListener('click', () => ponerSueno(null));

  /* ---------- Ánimo ---------- */
  const ANIMOS = ['Muy mal', 'Mal', 'Regular', 'Bien', 'Muy bien'];
  const BOCAS = ['M8 17.5q4-5 8 0', 'M8.5 16.5q3.5-2.5 7 0', 'M8.5 16h7', 'M8.5 15q3.5 2.5 7 0', 'M8 14.5q4 5 8 0'];
  ANIMOS.forEach((nombre, i) => {
    const b = crear('button', { type: 'button', class: 'cara', 'data-animo': i + 1 });
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9 9.5v.5M15 9.5v.5"/><path d="${BOCAS[i]}"/></svg><span>${nombre}</span>`;
    b.addEventListener('click', () => cambiarDia((d) => {
      if (d.animo === i + 1) delete d.animo; // tocar otra vez lo quita
      else d.animo = i + 1;
    }));
    $('#caras').append(b);
  });
  function pintarAnimo() {
    const { animo } = diaVisto();
    for (const b of $$('[data-animo]')) b.setAttribute('aria-pressed', Number(b.dataset.animo) === animo);
  }

  /* ---------- Día que se está viendo ---------- */
  const formatoDia = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const formatoConAno = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  function moverDia(n) {
    const f = datos.fechaVista();
    datos.verDia(datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + n)));
    pintar();
  }
  $('#dia-antes').addEventListener('click', () => moverDia(-1));
  $('#dia-despues').addEventListener('click', () => moverDia(1));
  $('#dia-hoy').addEventListener('click', () => {
    datos.verDia(null);
    pintar();
    $('#dia-antes').focus({ preventScroll: true });
  });
  function pintarDia() {
    const esHoy = datos.viendoHoy();
    const fecha = datos.fechaVista();
    const hoy = datos.fechaDelDia();
    const ayer = datos.clave(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1));
    const texto = (fecha.getFullYear() === hoy.getFullYear() ? formatoDia : formatoConAno).format(fecha).replace(',', '');
    $('#dia-visto').textContent = esHoy ? 'Hoy' : datos.claveVista() === ayer ? `Ayer, ${texto.replace(/^\S+ /, '')}` : texto;
    $('#dia-despues').disabled = esHoy;
    $('#dia-hoy').hidden = esHoy;
    $('[data-vista="hoy"]').classList.toggle('pasado', !esHoy);
    for (const e of $$('[data-pasado]')) e.textContent = esHoy ? e.dataset.hoy : e.dataset.pasado;
  }

  /* ---------- Todo ---------- */
  let clavePintada = '';
  function pintar() {
    clavePintada = datos.claveHoy();
    pintarDia();
    pintarAgua();
    pintarSueno();
    pintarAnimo();
    Mi.energia.pintar(ANIMOS);
    Mi.actividad.pintar();
    Mi.foco.pintar();
    Mi.foco.pintarMaterias();
    Mi.listas.pintar();
    Mi.medallas.pintar();
    Mi.tudia.pintar();
    Mi.universidad.pintarHoy();
    Mi.tarjetas.acomodar();
    Mi.respaldo.pintar();
    Mi.habitos.pintar();
    Mi.semana.pintar();
  }
  return {
    pintar,
    beber,
    deshacerAgua,
    ANIMOS,
    ponerAnimo(n) { cambiarDia((d) => { d.animo = n; }); },
    // Con la app abierta de un día para otro, las tarjetas empiezan de cero.
    revisarDia() { if (datos.claveHoy() !== clavePintada && arrastre === null) pintar(); },
  };
})();

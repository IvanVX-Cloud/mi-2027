/* Medallas del día, frase del día y modo mínimo. */
window.Mi = window.Mi || {};

Mi.medallas = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiarDia } = ui;
  const sumar = (lista = []) => lista.reduce((a, b) => a + b, 0);

  const MEDALLAS = [
    { id: 'agua', nombre: 'Agua', gana: (d, m) => sumar(d.agua) >= m.vasos,
      dibujo: ['000010000', '000111000', '000111000', '001111100', '011111110', '011111110', '011111110', '001111100', '000111000'] },
    { id: 'sueno', nombre: 'Sueño', gana: (d, m) => d.sueno >= m.suenoMin && d.sueno <= m.suenoMax,
      dibujo: ['000111100', '001110000', '011100000', '011100000', '011100000', '011100000', '001110001', '000111110', '000011100'] },
    { id: 'ejercicio', nombre: 'Ejercicio', gana: (d) => d.ejercicio === true,
      dibujo: ['000000000', '010000010', '110000011', '110000011', '111111111', '110000011', '110000011', '010000010', '000000000'] },
    { id: 'rutina', nombre: 'Rutina', gana: (d) => datos.estado.rutina.every((r) => d.rutina?.[r.id] === true),
      dibujo: ['000011100', '000111000', '001110000', '011111100', '000111000', '001110000', '001100000', '011000000', '010000000'] },
    { id: 'foco', nombre: 'Foco', gana: (d, m) => (d.foco || 0) >= m.bloquesFoco,
      dibujo: ['001111100', '010000010', '100111001', '101000101', '101010101', '101000101', '100111001', '010000010', '001111100'] },
    { id: 'lectura', nombre: 'Lectura', gana: (d, m) => sumar(d.lectura) >= m.paginas,
      dibujo: ['000000000', '011101110', '100010001', '100010001', '100010001', '100010001', '100010001', '111101111', '000010000'] },
  ];
  const COMPLETO = { id: 'dia', nombre: 'Día completo',
    dibujo: ['000010000', '000010000', '000111000', '111111111', '011111110', '001111100', '001111100', '011101110', '010000010'] };

  // Sin ejercicios en la rutina, esa medalla no se pide.
  // Tampoco las de tarjetas que escondiste en Hoy.
  const posibles = () => MEDALLAS.filter((m) => datos.tarjetaVisible(m.id) && (m.id !== 'rutina' || datos.estado.rutina.length > 0));

  function ganadas() {
    const dia = datos.dia(datos.claveVista());
    const lista = posibles();
    const si = lista.filter((m) => m.gana(dia, datos.estado.metas)).map((m) => m.id);
    if (lista.length && si.length === lista.length) si.push(COMPLETO.id);
    return new Set(si);
  }

  // Hace un cambio y, si con eso se gana algo, lo celebra.
  function celebrar(fn) {
    const antes = ganadas();
    if (!fn()) return;
    const nuevas = [...ganadas()].filter((id) => !antes.has(id));
    if (nuevas.includes(COMPLETO.id)) {
      ui.avisar('¡Día completo! Ganaste todas las medallas.');
      Mi.animacion.fiesta();
    } else if (nuevas.length) {
      Mi.animacion.premiar();
      ui.avisar(`¡Medalla de ${MEDALLAS.find((m) => m.id === nuevas[0]).nombre.toLowerCase()} ganada!`);
    }
  }

  function pintarMedallas() {
    const si = ganadas();
    const lista = posibles();
    $('#medallas-cuenta').textContent = `${lista.filter((m) => si.has(m.id)).length} de ${lista.length} ${datos.viendoHoy() ? 'hoy' : 'ese día'}`;
    $('#medallas').replaceChildren(...[...lista, COMPLETO].map((m) => {
      const ganada = si.has(m.id);
      const icono = crear('div', { class: 'medalla-icono' });
      led.dibujar(icono, m.dibujo, ganada ? 'Ganada' : 'Pendiente');
      return crear('li', { class: ganada ? 'ganada' : '' }, icono, crear('span', {}, m.nombre));
    }));
  }

  /* ---------- Frase del día ---------- */
  const FRASES = [
    'Un paso pequeño también mueve el día.',
    'Hoy no tiene que ser perfecto para ser bueno.',
    'Empieza por lo que tienes cerca.',
    'Descansar también es avanzar.',
    'Lo que repites con cariño se vuelve parte de ti.',
    'Haz espacio para una sola cosa importante.',
    'Tu ritmo es suficiente.',
    'Cuida tu energía como cuidas tu tiempo.',
    'Volver a empezar cuenta como empezar.',
    'Un vaso de agua y una respiración: ya comenzaste.',
    'La constancia se construye en días normales.',
    'Di que no a algo para decirte que sí.',
    'Lo simple, hecho hoy, vale mucho.',
    'Mira cuánto has avanzado, no solo cuánto falta.',
    'Tu cuerpo te acompaña todo el día: trátalo bien.',
    'Una página hoy es un libro más adelante.',
    'Pedir ayuda también es una forma de fuerza.',
    'Elige lo que te deja en paz al final del día.',
    'Cinco minutos bastan para romper la inercia.',
    'Háblate como le hablarías a alguien que quieres.',
    'No todo es urgente, aunque lo parezca.',
    'Hoy puedes soltar algo que ya pesa demasiado.',
    'Celebra lo pequeño: ahí pasa casi todo.',
    'La calma también se practica.',
    'Un mal rato no define el día entero.',
    'Llama a esa persona en la que estás pensando.',
    'Duerme como si mañana importara, porque importa.',
    'Haz hoy algo que agradezcas mañana.',
    'La curiosidad abre más puertas que la prisa.',
    'Termina una cosa antes de abrir otra.',
    'Todo lo que crece necesita tiempo.',
  ];
  function pintarFrase() {
    const d = datos.fechaDelDia();
    const numeroDeDia = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    $('#frase').textContent = FRASES[numeroDeDia % FRASES.length];
  }

  /* ---------- Modo mínimo ---------- */
  const enMinimo = () => datos.dia(datos.claveVista()).minimo === true;
  function pintarMinimo() {
    const si = enMinimo();
    $('[data-vista="hoy"]').classList.toggle('minimo', si && datos.viendoHoy()); // un día pasado se corrige completo
    $('#modo-minimo').setAttribute('aria-pressed', si);
    $('#aviso-minimo').hidden = !si;
  }
  $('#modo-minimo').addEventListener('click', () => {
    const si = !enMinimo();
    cambiarDia((d) => { if (si) d.minimo = true; else delete d.minimo; });
  });

  return {
    ganadas,
    posibles,
    dibujoDe: (id) => MEDALLAS.find((m) => m.id === id).dibujo,
    celebrar,
    pintar() {
      pintarMedallas();
      pintarFrase();
      pintarMinimo();
    },
  };
})();

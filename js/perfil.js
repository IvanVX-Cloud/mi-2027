/* Pantalla Perfil: nombre, resumen y metas diarias. */
window.Mi = window.Mi || {};

Mi.perfil = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar } = ui;

  const PASOS = ['011000000', '111000000', '111000110', '011001110', '000001110', '011000110', '011000000', '000000110', '000000110'];
  // Cada tarjeta tiene uno o más valores: [meta, para qué sirve, unidad, etiqueta corta].
  const TARJETAS = [
    { nombre: 'Agua', icono: 'agua', valores: [['vasos', 'vasos de agua', 'vasos al día']] },
    { nombre: 'Sueño', icono: 'sueno', valores: [['suenoMin', 'horas mínimas de sueño', 'horas', 'Mínimo'], ['suenoMax', 'horas máximas de sueño', 'horas', 'Máximo']] },
    { nombre: 'Pasos', dibujo: PASOS, valores: [['pasos', 'pasos', 'pasos al día']] },
    { nombre: 'Ejercicio', icono: 'ejercicio', valores: [['diasEjercicio', 'días de ejercicio', 'días por semana']] },
    { nombre: 'Foco', icono: 'foco', valores: [['bloquesFoco', 'bloques de foco', 'bloques al día']] },
    { nombre: 'Lectura', icono: 'lectura', valores: [['paginas', 'páginas', 'páginas al día']] },
  ];
  const controles = []; // funciones que actualizan cada número

  function ponerMeta(meta, valor) {
    cambiar((e) => {
      e.metas[meta] = datos.ajustar(meta, valor);
      // El mínimo de sueño nunca puede pasar al máximo.
      if (meta === 'suenoMin') e.metas.suenoMax = Math.max(e.metas.suenoMax, e.metas.suenoMin);
      if (meta === 'suenoMax') e.metas.suenoMin = Math.min(e.metas.suenoMin, e.metas.suenoMax);
    });
    Mi.pintarTodo();
  }

  // Número LED con botones − y +. Al tocar el número se puede escribir.
  function control([meta, nombre, unidad, etiqueta]) {
    const [, min, max, salto] = datos.METAS[meta];
    const numero = crear('button', { type: 'button', class: 'meta-numero' });
    const campo = crear('input', {
      type: 'number', class: 'campo', inputmode: 'decimal', min, max, step: meta.startsWith('sueno') ? 0.5 : 1, 'aria-label': `Escribir ${nombre}`,
    });
    const boton = (signo, texto) => {
      const b = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `${texto} ${nombre}` }, signo < 0 ? '−' : '+');
      b.addEventListener('click', () => ponerMeta(meta, datos.estado.metas[meta] + signo * salto));
      return b;
    };
    const menos = boton(-1, 'Bajar');
    const mas = boton(1, 'Subir');
    campo.hidden = true;

    numero.addEventListener('click', () => {
      campo.value = datos.estado.metas[meta];
      numero.hidden = true;
      campo.hidden = false;
      campo.select();
    });
    let cancelado = false;
    campo.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== 'Escape') return;
      ev.preventDefault(); // si no, el mismo Enter volvería a abrir el campo
      cancelado = ev.key === 'Escape';
      campo.blur();
      numero.focus();
    });
    campo.addEventListener('blur', () => {
      const texto = campo.value;
      campo.hidden = true;
      numero.hidden = false;
      if (!cancelado && texto !== '' && Number(texto) !== datos.estado.metas[meta]) ponerMeta(meta, Number(texto));
      cancelado = false;
    });

    controles.push(() => {
      const valor = datos.estado.metas[meta];
      const texto = meta === 'inicioDia' ? `${valor}:00` : String(valor).replace('.', ',');
      led.pintar(numero, texto, `${texto} ${unidad}`);
      numero.setAttribute('aria-label', `${nombre}: ${texto}. Toca para escribir otro número.`);
      menos.disabled = valor <= min;
      mas.disabled = valor >= max;
    });
    const caja = crear('div', { class: 'meta-control' });
    if (etiqueta) caja.append(crear('p', { class: 'nota' }, etiqueta));
    caja.append(numero, campo, crear('p', { class: 'nota' }, unidad), crear('div', { class: 'meta-botones' }, menos, mas));
    return caja;
  }

  $('#metas-diarias').append(...TARJETAS.map((t) => {
    const icono = crear('div', { class: 'meta-icono', 'aria-hidden': 'true' });
    led.dibujar(icono, t.dibujo || Mi.medallas.dibujoDe(t.icono), '');
    return crear('article', { class: 'tarjeta vidrio meta' },
      crear('div', { class: 'meta-cabeza' }, icono, crear('h3', {}, t.nombre)),
      crear('div', { class: 'meta-valores' }, ...t.valores.map(control)));
  }));
  $('#inicio-dia').append(control(['inicioDia', 'hora en que empieza el día', 'de la madrugada']));

  // Un día cuenta como registrado si tiene al menos un dato.
  const tieneAlgo = (v) => (Array.isArray(v) ? v.length > 0
    : v !== null && typeof v === 'object' ? Object.values(v).some(Boolean) : Boolean(v));

  const conDatos = (dia) => Object.values(dia).some(tieneAlgo);

  function pintar() {
    const { nombre } = datos.estado.perfil;
    if (document.activeElement !== $('#campo-nombre')) $('#campo-nombre').value = nombre;
    $('#inicial').textContent = [...nombre][0]?.toLocaleUpperCase('es') || '?';

    const dias = Object.values(datos.estado.dias).filter(conDatos).length;
    const { rachas, habitos } = datos.estado.listas;
    const mejor = Math.max(0, ...rachas.map((r) => datos.racha('rachas', r.id).record), ...habitos.map((h) => datos.racha('habitos', h.id).record));
    led.pintar($('#total-dias'), String(dias));
    led.pintar($('#mejor-racha'), String(mejor));
    for (const actualizar of controles) actualizar();
  }

  function ponerNombre(texto) {
    const ok = cambiar((e) => {
      e.perfil.nombre = texto.trim().slice(0, 40);
      e.perfil.bienvenida = true;
    });
    Mi.pintarTodo();
    return ok;
  }
  $('#campo-nombre').addEventListener('change', (ev) => {
    if (ponerNombre(ev.target.value)) ui.avisar('Nombre guardado');
  });
  $('#campo-nombre').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.target.blur(); });

  return { pintar, ponerNombre, conDatos };
})();

/* Gráfico de energía: sueño arriba y ánimo abajo, con los mismos días. */
window.Mi = window.Mi || {};

Mi.energia = (() => {
  const { datos, ui } = Mi;
  const { $, $$, crear, numero } = ui;
  const NS = 'http://www.w3.org/2000/svg';
  const caja = $('#grafico');
  const globo = $('#globo');

  const corta = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
  const larga = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });

  // Medidas en píxeles reales, para que el texto no se achique en el celular.
  const M = { izq: 62, der: 8, suenoArriba: 26, suenoAlto: 110, animoArriba: 174, animoAlto: 72, alto: 280 };
  const ySueno = (h) => M.suenoArriba + M.suenoAlto * (1 - h / 12);
  const yAnimo = (a) => M.animoArriba + M.animoAlto * (1 - (a - 1) / 4);

  let cuantos = 14;
  let nombres = [];
  let serie = [];
  let elegido = null;

  function svg(etiqueta, atributos, texto) {
    const e = document.createElementNS(NS, etiqueta);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    if (texto !== undefined) e.textContent = texto;
    return e;
  }
  const ancho = () => caja.clientWidth;
  const paso = () => (ancho() - M.izq - M.der) / cuantos;
  const xDe = (i) => M.izq + paso() * (i + 0.5);

  // Barra de puntos LED: cada punto hacia arriba es media hora.
  const PUNTO = M.suenoAlto / 24;
  function barra(centro, an, horas) {
    const columnas = Math.max(1, Math.floor(an / PUNTO));
    const base = ySueno(0) - PUNTO / 2;
    const arriba = base - (horas * 2 - 1) * PUNTO - 0.1;
    return Array.from({ length: columnas }, (_, c) =>
      `M${centro + (c - (columnas - 1) / 2) * PUNTO} ${base}V${arriba}`).join('');
  }

  function leerSerie() {
    const fin = datos.fechaDelDia();
    return Array.from({ length: cuantos }, (_, i) => {
      const fecha = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - (cuantos - 1 - i));
      const { sueno, animo } = datos.dia(datos.clave(fecha));
      return { fecha, sueno, animo };
    });
  }

  function dibujar() {
    const w = ancho();
    if (!w) return;
    const s = svg('svg', { width: w, height: M.alto, 'aria-hidden': 'true' });
    const fin = w - M.der;
    const { suenoMin, suenoMax } = datos.estado.metas;

    s.append(svg('text', { x: 0, y: 12, class: 'g-titulo' }, 'Sueño'));
    s.append(svg('rect', {
      x: M.izq, width: fin - M.izq, class: 'g-meta',
      y: ySueno(suenoMax), height: Math.max(2, ySueno(suenoMin) - ySueno(suenoMax)),
    }));
    for (const h of [0, 6, 12]) {
      s.append(svg('line', { x1: M.izq, x2: fin, y1: ySueno(h), y2: ySueno(h), class: 'g-linea' }));
      s.append(svg('text', { x: M.izq - 10, y: ySueno(h) + 4, class: 'g-eje', 'text-anchor': 'end' }, `${h} h`));
    }
    s.append(svg('text', { x: 0, y: M.animoArriba - 16, class: 'g-titulo' }, 'Ánimo'));
    for (const a of [1, 3, 5]) {
      s.append(svg('line', { x1: M.izq, x2: fin, y1: yAnimo(a), y2: yAnimo(a), class: 'g-linea' }));
      s.append(svg('text', { x: M.izq - 10, y: yAnimo(a) + 4, class: 'g-eje', 'text-anchor': 'end' }, nombres[a - 1]));
    }

    const columna = svg('rect', { width: paso(), y: M.suenoArriba - 6, height: M.animoArriba + M.animoAlto - M.suenoArriba + 14, rx: 6, class: 'g-columna' });
    s.append(columna);

    const an = Math.min(20, Math.max(3, paso() - 4));
    let tramo = '';
    serie.forEach((d, i) => {
      if (d.sueno > 0) s.append(svg('path', { d: barra(xDe(i), an, d.sueno), class: 'g-barra' }));
      if (d.animo) tramo += `${serie[i - 1]?.animo ? 'L' : 'M'}${xDe(i)} ${yAnimo(d.animo)}`;
      const atras = cuantos - 1 - i;
      if (atras % (cuantos === 14 ? 3 : 7) === 0) {
        s.append(svg('text', { x: xDe(i), y: M.alto - 8, class: 'g-eje', 'text-anchor': atras === 0 ? 'end' : 'middle', dx: atras === 0 ? Math.min(12, paso() / 2) : 0 },
          atras === 0 ? 'Hoy' : corta.format(d.fecha)));
      }
    });
    if (tramo) s.append(svg('path', { d: tramo, class: 'g-tramo' }));
    const radio = cuantos === 14 || w > 480 ? 5 : 4;
    serie.forEach((d, i) => { if (d.animo) s.append(svg('circle', { cx: xDe(i), cy: yAnimo(d.animo), r: radio, class: 'g-punto' })); });

    caja.querySelector('svg')?.remove();
    caja.prepend(s);
    elegir(elegido);
  }

  function elegir(i) {
    elegido = i;
    const columna = caja.querySelector('.g-columna');
    globo.hidden = i === null;
    if (columna) columna.style.display = i === null ? 'none' : '';
    if (i === null || !columna) return;
    const d = serie[i];
    columna.setAttribute('x', xDe(i) - paso() / 2);
    globo.replaceChildren(
      crear('strong', {}, larga.format(d.fecha)),
      crear('span', {}, `Sueño: ${d.sueno === undefined ? 'sin registrar' : `${numero(d.sueno)} h`}`),
      crear('span', {}, `Ánimo: ${d.animo ? nombres[d.animo - 1].toLowerCase() : 'sin registrar'}`),
    );
    const mitad = globo.offsetWidth / 2;
    globo.style.left = `${Math.min(ancho() - mitad, Math.max(mitad, xDe(i)))}px`;
  }

  function enPunto(ev) {
    const x = ev.clientX - caja.getBoundingClientRect().left - M.izq;
    elegir(Math.min(cuantos - 1, Math.max(0, Math.floor(x / paso()))));
  }
  caja.addEventListener('pointermove', enPunto);
  caja.addEventListener('pointerdown', enPunto);
  caja.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') elegir(null); });
  caja.addEventListener('blur', () => elegir(null));
  caja.addEventListener('keydown', (ev) => {
    const actual = elegido === null ? cuantos - 1 : elegido;
    if (ev.key === 'ArrowLeft') elegir(Math.max(0, actual - 1));
    else if (ev.key === 'ArrowRight') elegir(Math.min(cuantos - 1, actual + 1));
    else if (ev.key === 'Escape') elegir(null);
    else return;
    ev.preventDefault();
  });

  const promedio = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

  function pintar(animos = nombres) {
    nombres = animos;
    serie = leerSerie();
    const suenos = serie.map((d) => d.sueno).filter((x) => x !== undefined);
    const ganimos = serie.map((d) => d.animo).filter(Boolean);
    const hay = suenos.length + ganimos.length > 0;
    $('#energia-vacio').hidden = hay;
    $('#energia-datos').hidden = !hay;

    const partes = [];
    if (suenos.length) partes.push(`Sueño promedio: ${numero(Math.round(promedio(suenos) * 10) / 10)} h`);
    if (ganimos.length) partes.push(`Ánimo promedio: ${nombres[Math.round(promedio(ganimos)) - 1].toLowerCase()}`);
    $('#energia-resumen').textContent = partes.join(' · ');

    $('#energia-filas').replaceChildren(...serie.filter((d) => d.sueno !== undefined || d.animo).reverse().map((d) =>
      crear('tr', {},
        crear('th', { scope: 'row' }, corta.format(d.fecha)),
        crear('td', {}, d.sueno === undefined ? '–' : `${numero(d.sueno)} h`),
        crear('td', {}, d.animo ? nombres[d.animo - 1] : '–'))));
    for (const b of $$('[data-dias]')) b.setAttribute('aria-pressed', Number(b.dataset.dias) === cuantos);
    dibujar();
  }

  for (const b of $$('[data-dias]')) {
    b.addEventListener('click', () => { cuantos = Number(b.dataset.dias); elegido = null; pintar(); });
  }
  let anchoPrevio = 0;
  new ResizeObserver(() => {
    if (ancho() !== anchoPrevio) { anchoPrevio = ancho(); dibujar(); }
  }).observe(caja);

  return { pintar };
})();

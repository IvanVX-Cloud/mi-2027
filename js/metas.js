/* Pantalla Metas: rueda de la vida, metas del año y Top 10. */
window.Mi = window.Mi || {};

Mi.metas = (() => {
  const { datos, led, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const { AREAS } = datos; // [[clave, nombre], …] en el orden de la rueda
  const nombreDe = (area) => AREAS.find(([clave]) => clave === area)?.[1] || '';
  const mesActual = () => datos.claveHoy().slice(0, 7);
  const enlazar = (nombres) => new Intl.ListFormat('es').format(nombres);

  /* ---------- Rueda de puntos ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const ANILLOS = 10;
  const R0 = 56; // radio del primer anillo
  const PASO = 11;
  const PORCION = (2 * Math.PI) / AREAS.length;
  const svg = $('#rueda');
  const puntos = {}; // área → lista de [anillo, punto]
  const letreros = {};
  const marcas = {};
  const nuevo = (tipo, atributos, padre) => {
    const e = document.createElementNS(NS, tipo);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    padre.append(e);
    return e;
  };
  // De rosa en el centro a azul en el borde.
  const colorDe = (anillo) => {
    const t = (anillo - 1) / (ANILLOS - 1);
    const [a, b, p] = t < 0.5 ? [[255, 139, 203], [204, 172, 255], t * 2] : [[204, 172, 255], [128, 184, 255], t * 2 - 1];
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(' ')})`;
  };
  const polar = (r, ang) => [(r * Math.cos(ang)).toFixed(2), (r * Math.sin(ang)).toFixed(2)];

  AREAS.forEach(([area, nombre], i) => {
    const desde = -Math.PI / 2 + i * PORCION;
    const grupo = nuevo('g', { class: 'porcion', 'data-area': area }, svg);
    const fin = R0 + PASO * ANILLOS;
    const [x1, y1] = polar(fin, desde);
    const [x2, y2] = polar(fin, desde + PORCION);
    nuevo('path', { class: 'zona', d: `M0 0L${x1} ${y1}A${fin} ${fin} 0 0 1 ${x2} ${y2}Z` }, grupo);

    puntos[area] = [];
    for (let k = 1; k <= ANILLOS; k++) {
      const r = R0 + PASO * (k - 1);
      const cantidad = Math.floor((r * PORCION - 5) / PASO);
      const centro = desde + PORCION / 2;
      for (let j = 0; j < cantidad; j++) {
        const [cx, cy] = polar(r, centro + ((j - (cantidad - 1) / 2) * PASO) / r);
        puntos[area].push([k, nuevo('circle', { cx, cy, r: 3.7, style: `--color: ${colorDe(k)}` }, grupo)]);
      }
    }

    // El nombre sigue la curva; en la mitad de abajo va al revés para que se lea derecho.
    const abajo = Math.sin(desde + PORCION / 2) > 0;
    const radio = fin + (abajo ? 15 : 4);
    const [ax, ay] = polar(radio, abajo ? desde + PORCION : desde);
    const [bx, by] = polar(radio, abajo ? desde : desde + PORCION);
    nuevo('path', { id: `curva-${area}`, d: `M${ax} ${ay}A${radio} ${radio} 0 0 ${abajo ? 0 : 1} ${bx} ${by}`, fill: 'none', stroke: 'none' }, grupo);
    marcas[area] = nuevo('path', { class: 'antes' }, grupo); // nivel del mes con que se compara
    letreros[area] = nuevo('text', {}, grupo);
    nuevo('textPath', { href: `#curva-${area}`, startOffset: '50%' }, letreros[area]).textContent = nombre;

    // Tocar la rueda también valora el área, según qué tan lejos del centro toques.
    grupo.addEventListener('click', (ev) => {
      const caja = svg.getBoundingClientRect();
      const escala = svg.viewBox.baseVal.width / caja.width;
      const lejos = Math.hypot(ev.clientX - caja.left - caja.width / 2, ev.clientY - caja.top - caja.height / 2) * escala;
      if (lejos < R0 - PASO) return;
      valorar(area, Math.min(ANILLOS, Math.max(1, Math.round((lejos - R0) / PASO) + 1)));
    });
  });

  /* ---------- Deslizadores ---------- */
  // Deslizador con riel de luces LED.
  function deslizador(atributos, alMover) {
    const campo = crear('input', { type: 'range', ...atributos });
    const caja = crear('div', { class: 'deslizador' }, crear('div', { class: 'riel', 'aria-hidden': 'true' }), campo);
    campo.addEventListener('input', () => alMover(Number(campo.value)));
    return {
      caja,
      poner(valor, texto) {
        campo.value = valor;
        campo.setAttribute('aria-valuetext', texto);
        caja.style.setProperty('--lleno', valor / Number(campo.max));
      },
    };
  }

  const controles = {};
  for (const [area, nombre] of AREAS) {
    const control = deslizador({ id: `area-${area}`, min: 0, max: ANILLOS, step: 1 }, (v) => valorar(area, v));
    const valor = crear('span', { class: 'area-valor', 'aria-hidden': 'true' });
    const cambio = crear('span', { class: 'area-cambio' });
    const fila = crear('div', { class: 'area' }, crear('label', { for: `area-${area}` }, nombre), control.caja, valor, cambio);
    const resaltar = (si) => svg.querySelector(`[data-area="${area}"]`).classList.toggle('activa', si);
    fila.addEventListener('focusin', () => resaltar(true));
    fila.addEventListener('focusout', () => resaltar(false));
    fila.addEventListener('pointerenter', () => resaltar(true));
    fila.addEventListener('pointerleave', () => resaltar(fila.contains(document.activeElement)));
    $('#areas').append(fila);
    controles[area] = { control, valor, cambio };
  }

  function valorar(area, valor) {
    cambiar((e) => {
      if (valor) e.rueda[area] = valor;
      else delete e.rueda[area];
      // Cada mes queda guardado como estaba la última vez que lo tocaste.
      if (Object.keys(e.rueda).length) e.ruedaHistoria[mesActual()] = { ...e.rueda };
      else delete e.ruedaHistoria[mesActual()];
    });
    pintarRueda();
  }

  const promediar = (r) => {
    const valores = AREAS.map(([area]) => r[area]).filter(Boolean);
    return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
  };
  const conComa = (n) => n.toFixed(1).replace('.', ',');

  /* ---------- Comparar con otro mes ---------- */
  const nombreMes = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
  const textoMes = (mes) => { const [a, m] = mes.split('-').map(Number); return nombreMes.format(new Date(a, m - 1, 1)); };
  let comparado; // sin elegir: el mes más reciente; '' = no comparar
  $('#comparar').addEventListener('change', (ev) => { comparado = ev.target.value; pintarRueda(); });

  function pintarComparacion() {
    const { rueda, ruedaHistoria } = datos.estado;
    const meses = Object.keys(ruedaHistoria).filter((m) => m < mesActual()).sort().reverse();
    const mes = comparado === '' || meses.includes(comparado) ? comparado : meses[0] || '';
    $('#caja-comparar').hidden = !meses.length;
    $('#sin-historia').hidden = meses.length > 0 || !Object.keys(rueda).length;
    $('#comparar').replaceChildren(crear('option', { value: '' }, 'No comparar'), ...meses.map((m) => crear('option', { value: m }, textoMes(m))));
    $('#comparar').value = mes;

    const antes = ruedaHistoria[mes] || {};
    AREAS.forEach(([area], i) => {
      const a = antes[area];
      const r = R0 + PASO * (a - 0.5);
      const desde = -Math.PI / 2 + i * PORCION;
      const [x1, y1] = polar(r, desde + 0.05);
      const [x2, y2] = polar(r, desde + PORCION - 0.05);
      marcas[area].setAttribute('d', a ? `M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}` : '');
      const dif = a && rueda[area] ? rueda[area] - a : null;
      const { cambio } = controles[area];
      cambio.textContent = dif === null ? '' : dif === 0 ? '=' : `${dif > 0 ? '+' : '−'}${Math.abs(dif)}`;
      if (dif === null) cambio.removeAttribute('aria-label');
      else cambio.setAttribute('aria-label', dif === 0 ? 'igual que antes' : `${Math.abs(dif)} ${dif > 0 ? 'más' : 'menos'} que antes`);
    });
    $('#areas').classList.toggle('comparando', Boolean(mes));
    // El promedio se compara solo con las áreas valoradas en los dos momentos.
    const comunes = AREAS.map(([area]) => area).filter((area) => rueda[area] && antes[area]);
    const media = (r) => conComa(promediar(Object.fromEntries(comunes.map((area) => [area, r[area]]))));
    const cuales = comunes.length === AREAS.length ? '' : ` en ${comunes.length === 1 ? 'el área que valoraste' : `las ${comunes.length} áreas que valoraste`} las dos veces`;
    $('#texto-comparar').textContent = !mes ? ''
      : `La línea ámbar es ${textoMes(mes)}.${comunes.length ? ` Tu promedio${cuales} era ${media(antes)} y ahora es ${media(rueda)}.` : ''}`;
  }

  function pintarRueda() {
    pintarComparacion();
    const { rueda } = datos.estado;
    for (const [area] of AREAS) {
      const v = rueda[area] || 0;
      for (const [anillo, punto] of puntos[area]) punto.classList.toggle('on', anillo <= v);
      letreros[area].classList.toggle('sin-valor', !v);
      controles[area].control.poner(v, v ? `${v} de 10` : 'Sin valorar');
      controles[area].valor.textContent = v || '–';
    }

    const valoradas = AREAS.filter(([area]) => rueda[area]);
    const faltan = AREAS.length - valoradas.length;
    const promedio = promediar(rueda);
    const texto = promedio === null ? '--' : conComa(promedio);
    led.pintar($('#promedio'), texto, promedio === null ? 'Sin promedio todavía' : `Promedio: ${texto} de 10`);
    svg.setAttribute('aria-label', `Rueda de la vida. ${AREAS.map(([a, n]) => `${n}: ${rueda[a] || 'sin valorar'}`).join(', ')}.`);

    let lectura;
    if (!valoradas.length) lectura = 'Mueve cada deslizador del 1 al 10 según cómo sientes esa área hoy.';
    else if (faltan) lectura = `Te ${faltan === 1 ? 'falta 1 área' : `faltan ${faltan} áreas`} por valorar. El promedio cuenta solo las que ya valoraste.`;
    else {
      const valores = valoradas.map(([area]) => rueda[area]);
      const max = Math.max(...valores);
      const min = Math.min(...valores);
      const con = (v) => enlazar(valoradas.filter(([area]) => rueda[area] === v).map(([, n]) => n));
      lectura = max === min ? 'Todas tus áreas están al mismo nivel.' : `Lo más alto: ${con(max)}. Lo que pide más atención: ${con(min)}.`;
    }
    $('#lectura-rueda').textContent = lectura;
  }

  /* ---------- Metas del año ---------- */
  const ventana = $('#editor-meta');
  let abierta = null; // id de la meta que se edita, o null si es nueva
  $('#meta-area').append(crear('option', { value: '' }, 'Sin área'), ...AREAS.map(([clave, nombre]) => crear('option', { value: clave }, nombre)));

  function abrir(meta) {
    abierta = meta?.id || null;
    $('#t-meta').textContent = meta ? 'Cambiar meta' : 'Nueva meta';
    $('#meta-texto').value = meta?.texto || '';
    $('#meta-area').value = meta?.area || '';
    $('#meta-fecha').value = meta?.fecha || '';
    $('#meta-pasos').value = (meta?.pasos || []).map((p) => p.texto).join('\n');
    $('#meta-eliminar').hidden = !meta;
    ventana.showModal();
    $('#meta-texto').focus();
  }
  $('#meta-nueva').addEventListener('click', () => abrir());
  ventana.querySelector('form').addEventListener('submit', (ev) => {
    if (ev.submitter?.value === 'cancelar') return;
    const texto = $('#meta-texto').value.trim();
    if (!texto) {
      ev.preventDefault();
      ui.reclamar($('#meta-texto'), 'Escribe tu meta.');
      return;
    }
    const area = $('#meta-area').value;
    const fecha = $('#meta-fecha').value;
    const renglones = $('#meta-pasos').value.split('\n').map((r) => r.trim().slice(0, 100)).filter(Boolean).slice(0, 20);
    cambiar((e) => {
      const meta = e.metasAno.find((m) => m.id === abierta);
      const antes = meta?.pasos || [];
      // Un paso conserva su marca aunque cambie de lugar o, si no cambió la cantidad, de nombre.
      const pasos = renglones.map((r, i) => ({
        texto: r,
        hecho: (antes.find((p) => p.texto === r) || (renglones.length === antes.length && !renglones.includes(antes[i].texto) ? antes[i] : null))?.hecho === true,
      }));
      const avance = pasos.length ? datos.avanceDe(pasos) : Math.round((meta?.avance || 0) / 10) * 10;
      if (meta) Object.assign(meta, { texto, area, fecha, pasos, avance });
      else if (e.metasAno.length < datos.TOPE_METAS) e.metasAno.push({ id: datos.nuevoId(), texto, area, fecha, pasos, avance });
    });
    pintarMetas();
  });
  $('#meta-eliminar').addEventListener('click', async () => {
    const meta = datos.estado.metasAno.find((m) => m.id === abierta);
    if (!meta) return;
    if (!await ui.confirmar({ titulo: '¿Eliminar esta meta?', detalle: `«${meta.texto}» y su avance se borrarán. No se puede deshacer.`, aceptar: 'Eliminar' })) return;
    cambiar((e) => { e.metasAno = e.metasAno.filter((m) => m.id !== meta.id); });
    ventana.close();
    pintarMetas();
    $('#meta-nueva').focus();
  });

  const fechaLarga = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
  function textoPlazo({ fecha, avance }) {
    if (!fecha) return '';
    const [a, m, d] = fecha.split('-').map(Number);
    const hoy = datos.fechaDelDia();
    const faltan = Math.round((Date.UTC(a, m - 1, d) - Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
    const dia = fechaLarga.format(new Date(a, m - 1, d));
    if (avance === 100) return `Fecha límite: ${dia}`;
    if (faltan === 0) return 'La fecha límite es hoy';
    const dias = `${Math.abs(faltan)} ${Math.abs(faltan) === 1 ? 'día' : 'días'}`;
    return faltan > 0 ? `Hasta el ${dia} · ${Math.abs(faltan) === 1 ? 'falta' : 'faltan'} ${dias}` : `La fecha era el ${dia} · hace ${dias}`;
  }

  function tarjetaMeta(meta) {
    const estado = crear('p', { class: 'meta-avance' });
    const tarjeta = crear('article', { class: 'tarjeta vidrio meta-ano' });
    const plazo = crear('p', { class: 'nota meta-plazo' });
    function avanzar(fn) {
      const actual = datos.estado.metasAno.find((m) => m.id === meta.id);
      if (!actual) return;
      const antes = actual.avance;
      cambiar(() => fn(actual));
      mostrar(actual);
      contar();
      if (actual.avance === 100 && antes < 100) { ui.avisar('¡Meta lograda!'); Mi.animacion.fiesta(); }
    }
    // Con pasos se marcan casillas; sin pasos se mueve el avance a mano.
    const conPasos = meta.pasos.length > 0;
    const barra = crear('div', { class: 'barra', 'aria-hidden': 'true' }, crear('i'));
    const control = conPasos ? null : deslizador({ min: 0, max: 100, step: 10, 'aria-label': `Avance de ${meta.texto}` }, (avance) => avanzar((m) => { m.avance = avance; }));
    const lista = crear('ul', { class: 'marcas se-tacha meta-pasos' }, ...meta.pasos.map((p, i) => {
      const caja = crear('input', { type: 'checkbox' });
      caja.checked = p.hecho;
      caja.addEventListener('change', () => avanzar((m) => {
        m.pasos[i].hecho = caja.checked;
        m.avance = datos.avanceDe(m.pasos);
      }));
      return crear('li', {}, crear('label', { class: 'marca-item' }, caja, crear('span', {}, p.texto)));
    }));
    function mostrar({ avance, pasos, fecha }) {
      if (conPasos) ui.llenar(barra, avance / 100);
      else control.poner(avance, `${avance} por ciento`);
      const hechos = conPasos ? ` · ${pasos.filter((p) => p.hecho).length} de ${pasos.length} pasos` : '';
      estado.textContent = (avance === 100 ? '¡Lograda!' : `${avance} %`) + hechos;
      plazo.textContent = textoPlazo({ fecha, avance });
      plazo.hidden = !fecha;
      tarjeta.classList.toggle('lograda', avance === 100);
    }
    const editar = crear('button', { type: 'button', class: 'enlace', 'aria-label': `Editar ${meta.texto}` }, 'Editar');
    editar.addEventListener('click', () => abrir(datos.estado.metasAno.find((m) => m.id === meta.id)));
    tarjeta.append(
      crear('div', { class: 'fila-titulo' }, crear('p', { class: 'nota' }, nombreDe(meta.area) || 'Sin área'), editar),
      crear('h3', {}, meta.texto), plazo, ...(conPasos ? [lista, estado, barra] : [estado, control.caja]));
    mostrar(meta);
    return tarjeta;
  }
  function contar() {
    const { metasAno } = datos.estado;
    const logradas = metasAno.filter((m) => m.avance === 100).length;
    $('#cuenta-metas').textContent = metasAno.length ? `${logradas} de ${metasAno.length} ${logradas === 1 ? 'lograda' : 'logradas'}` : '';
  }
  function pintarMetas() {
    const { metasAno } = datos.estado;
    $('#metas-ano').replaceChildren(...metasAno.map(tarjetaMeta));
    $('#metas-vacio').hidden = metasAno.length > 0;
    $('#meta-nueva').disabled = metasAno.length >= datos.TOPE_METAS;
    contar();
  }

  /* ---------- Top 10 ---------- */
  let ordenando = false;
  const puestos = Array.from({ length: 10 }, (_, i) => {
    const numero = crear('div', { class: 'puesto-numero', 'aria-hidden': 'true' });
    led.pintar(numero, String(i + 1));
    const campo = crear('textarea', { rows: 1, class: 'puesto-texto', maxlength: 100, placeholder: 'Escribe aquí', 'aria-label': `Puesto ${i + 1}`, autocomplete: 'off', enterkeyhint: 'next' });
    const caja = crear('input', { type: 'checkbox', 'aria-label': `Cumplido: puesto ${i + 1}` });
    const marca = crear('label', { class: 'marca-item' }, caja);
    const mover = (hacia, signo, texto) => {
      const b = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `${texto} el puesto ${i + 1}` }, signo);
      b.disabled = i + hacia < 0 || i + hacia > 9;
      b.addEventListener('click', () => {
        cambiar((e) => { [e.top10[i], e.top10[i + hacia]] = [e.top10[i + hacia], e.top10[i]]; });
        pintarTop();
        // El foco acompaña a lo que se movió.
        const destino = puestos[i + hacia].flechas.children;
        (destino[hacia < 0 ? 0 : 1].disabled ? destino[hacia < 0 ? 1 : 0] : destino[hacia < 0 ? 0 : 1]).focus();
      });
      return b;
    };
    const flechas = crear('div', { class: 'flechas' }, mover(-1, '↑', 'Subir'), mover(1, '↓', 'Bajar'));
    const fila = crear('li', { class: 'puesto vidrio' }, numero, campo, marca, flechas);

    campo.addEventListener('input', () => {
      if (campo.value.includes('\n')) campo.value = campo.value.replace(/\s*\n\s*/g, ' '); // al pegar varias líneas
      cambiar((e) => {
        e.top10[i].texto = campo.value;
        if (!campo.value.trim()) e.top10[i].hecha = false;
      });
      pintarTop();
    });
    campo.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      if (i < 9) puestos[i + 1].campo.focus();
      else campo.blur();
    });
    caja.addEventListener('change', () => {
      cambiar((e) => { e.top10[i].hecha = caja.checked; });
      pintarTop();
    });
    $('#top10').append(fila);
    return { fila, campo, caja, marca, flechas };
  });
  $('#ordenar-top').addEventListener('click', () => { ordenando = !ordenando; pintarTop(); });

  function pintarTop() {
    const { top10 } = datos.estado;
    const llenos = top10.filter((p) => p.texto.trim()).length;
    if (llenos < 2) ordenando = false;
    puestos.forEach((p, i) => {
      const { texto, hecha } = top10[i];
      if (p.campo.value !== texto) p.campo.value = texto;
      p.caja.checked = hecha;
      p.marca.classList.toggle('invisible', !texto.trim());
      p.marca.hidden = ordenando;
      p.flechas.hidden = !ordenando;
      p.fila.classList.toggle('cumplido', hecha);
    });
    $('#ordenar-top').hidden = llenos < 2;
    $('#ordenar-top').textContent = ordenando ? 'Listo' : 'Cambiar orden';
  }

  function pintar() {
    pintarRueda();
    pintarMetas();
    pintarTop();
  }
  return { pintar };
})();

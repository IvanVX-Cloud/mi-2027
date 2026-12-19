/* Pasar clases, entregas y eventos al calendario del celular: un archivo .ics o uno por uno a Google Calendar. */
window.Mi = window.Mi || {};

Mi.calendario = (() => {
  const { datos, ui } = Mi;
  const { $, $$, crear } = ui;
  const CLAVE = 'mi2027:calendario'; // opciones y lo ya agregado; es de este aparato
  const MESES_SIN_FIN = 6; // hasta cuándo se envía una clase sin fecha final
  const SEMANA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const TIPOS = Object.fromEntries(datos.TIPOS_ENTREGA);
  const diaCorto = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' });

  let ajustes = { clases: true, entregas: true, eventos: true, avisoEntregas: '1440', avisoClases: '10', agregados: {} };
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE)) || {};
    for (const k of ['clases', 'entregas', 'eventos']) if (typeof x[k] === 'boolean') ajustes[k] = x[k];
    for (const k of ['avisoEntregas', 'avisoClases']) if (/^\d{0,5}$/.test(x[k])) ajustes[k] = x[k];
    if (x.agregados && typeof x.agregados === 'object' && !Array.isArray(x.agregados)) ajustes.agregados = x.agregados;
  } catch { /* valores iniciales */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(ajustes)); } catch { /* se usa solo ahora */ } };

  /* ---------- Fechas ---------- */
  const partes = (clave) => clave.split('-').map(Number);
  const masDias = (clave, n) => { const [a, m, d] = partes(clave); return datos.clave(new Date(a, m - 1, d + n)); };
  const masMeses = (clave, n) => { const [a, m, d] = partes(clave); return datos.clave(new Date(a, m - 1 + n, d)); };
  const hoy = () => datos.clave(new Date());
  const momento = (clave, hora, min = 0) => {
    const [a, m, d] = partes(clave);
    const [h, mi] = hora.split(':').map(Number);
    return new Date(a, m - 1, d, h, mi + min);
  };
  const compacta = (clave) => clave.replaceAll('-', '');
  const dos = (n) => String(n).padStart(2, '0');
  const local = (f) => `${compacta(datos.clave(f))}T${dos(f.getHours())}${dos(f.getMinutes())}00`;
  const enUTC = (f) => `${f.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;

  /* ---------- Qué se envía ---------- */
  // Primera vez que ocurre algo desde hoy; null si ya terminó.
  function primera(evento) {
    let clave = evento.fecha > hoy() ? evento.fecha : hoy();
    for (let i = 0; i < 366 * 4 + 1; i++) {
      if (evento.hasta && clave > evento.hasta) return null;
      if (datos.ocurre(evento, clave)) return clave;
      clave = masDias(clave, 1);
    }
    return null;
  }
  function reglaDe({ repite, fecha }) {
    const [, m, d] = partes(fecha);
    const hasta28 = Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',');
    return {
      dia: 'FREQ=DAILY', laboral: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', semana: 'FREQ=WEEKLY', quincena: 'FREQ=WEEKLY;INTERVAL=2',
      // En meses cortos cae en el último día, igual que en la agenda.
      mes: d <= 28 ? `FREQ=MONTHLY;BYMONTHDAY=${d}` : `FREQ=MONTHLY;BYMONTHDAY=${hasta28};BYSETPOS=-1`,
      ano: m === 2 && d === 29 ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1' : 'FREQ=YEARLY',
    }[repite];
  }

  function lista() {
    const { materias, entregas, campus } = datos.estado.universidad;
    const cosas = [];
    if (ajustes.clases) {
      for (const m of materias) {
        m.clases.forEach((c, i) => {
          let fecha = m.inicio > hoy() ? m.inicio : hoy();
          while ((momento(fecha, '12:00').getDay() || 7) !== c.dia) fecha = masDias(fecha, 1);
          const hasta = m.fin || masMeses(fecha, MESES_SIN_FIN);
          if (hasta < fecha) return;
          const inicio = momento(fecha, c.desde);
          cosas.push({
            uid: `clase-${m.id}-${i}`, titulo: `Clase de ${m.nombre}`, enlace: m.vivo || m.enlace || campus, detalle: m.profesor, fecha, inicio,
            fin: c.hasta ? momento(fecha, c.hasta) : momento(fecha, c.desde, 60), regla: `FREQ=WEEKLY;BYDAY=${SEMANA[c.dia % 7]}`, hasta, aviso: ajustes.avisoClases,
          });
        });
      }
    }
    if (ajustes.entregas) {
      for (const e of entregas) {
        if (e.hecha || e.fecha < hoy()) continue;
        const materia = materias.find((m) => m.id === e.materia);
        cosas.push({
          uid: `entrega-${e.id}`, titulo: `${TIPOS[e.tipo]}: ${e.titulo}`, enlace: e.enlace || materia?.enlace || campus, fecha: e.fecha,
          detalle: [materia?.nombre, e.hora && `Cierra a las ${e.hora}`].filter(Boolean).join('. '),
          // Ocupa la media hora antes del cierre.
          ...(e.hora ? { inicio: momento(e.fecha, e.hora, -30), fin: momento(e.fecha, e.hora) } : {}), aviso: ajustes.avisoEntregas,
        });
      }
    }
    if (ajustes.eventos) {
      for (const f of Mi.carrera.fechas()) {
        if (f.fecha >= hoy()) cosas.push({ uid: `matricula-${f.texto.replace(/[^\p{L}\d]+/gu, '-')}`, titulo: f.texto, detalle: f.detalle, enlace: '', fecha: f.fecha, aviso: '1440' });
      }
      for (const e of datos.estado.eventos) {
        const fecha = primera(e);
        if (!fecha || (!e.repite && e.fecha < hoy())) continue;
        cosas.push({
          uid: `evento-${e.id}`, titulo: e.texto, detalle: '', enlace: '', fecha, ...(e.hora ? { inicio: momento(fecha, e.hora), fin: momento(fecha, e.hora, 60) } : {}),
          regla: e.repite ? reglaDe(e) : '', hasta: e.hasta || '', excepto: (e.excepto || []).filter((f) => f >= fecha), hora: e.hora, aviso: e.hora ? '30' : '',
        });
      }
    }
    return cosas.sort((a, b) => (a.inicio || momento(a.fecha, '00:00')) - (b.inicio || momento(b.fecha, '00:00')));
  }
  function reglaCompleta(c) {
    if (!c.regla) return '';
    if (!c.hasta) return c.regla;
    return `${c.regla};UNTIL=${c.inicio ? enUTC(momento(c.hasta, '23:59')) : compacta(c.hasta)}`;
  }

  /* ---------- Archivo .ics (RFC 5545) ---------- */
  const escapar = (t) => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  // Cada renglón lleva como máximo 75 bytes; lo demás sigue en el siguiente.
  function doblar(renglon) {
    const codificador = new TextEncoder();
    let salida = '';
    let largo = 0;
    for (const letra of renglon) {
      const n = codificador.encode(letra).length;
      if (largo + n > 74) { salida += '\r\n '; largo = 1; }
      salida += letra;
      largo += n;
    }
    return salida;
  }
  const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const desfase = (min) => `${min < 0 ? '-' : '+'}${dos(Math.floor(Math.abs(min) / 60))}${dos(Math.abs(min) % 60)}`;
  // Describe la hora local y sus cambios de horario de los próximos años.
  function zonaHoraria(nombre) {
    const de = (t) => -new Date(t).getTimezoneOffset();
    const HORA = 3600000;
    const desde = Math.floor(Date.now() / HORA) * HORA - 400 * 24 * HORA;
    const bloques = [];
    const bloque = (t, antes, despues) => {
      const tipo = despues > Math.min(antes, despues) && antes !== despues ? 'DAYLIGHT' : 'STANDARD';
      const inicio = new Date(t + antes * 60000).toISOString().slice(0, 19).replace(/[-:]/g, '');
      bloques.push(`BEGIN:${tipo}`, `DTSTART:${inicio}`, `TZOFFSETFROM:${desfase(antes)}`, `TZOFFSETTO:${desfase(despues)}`, `END:${tipo}`);
    };
    bloque(desde, de(desde), de(desde));
    for (let t = desde; t < desde + 5 * 366 * 24 * HORA; t += 24 * HORA) {
      if (de(t) === de(t + 24 * HORA)) continue;
      let a = t;
      let b = t + 24 * HORA;
      while (b - a > 60000) { const medio = Math.floor((a + b) / 120000) * 60000; if (de(medio) === de(t)) a = medio; else b = medio; }
      bloque(b, de(t), de(b));
    }
    return ['BEGIN:VTIMEZONE', `TZID:${nombre}`, ...bloques, 'END:VTIMEZONE'];
  }

  // Lo que dura todo el día avisa a las 9 de la mañana, no a medianoche.
  function cuandoAvisar({ inicio, aviso }) {
    const antes = Number(aviso) - (inicio ? 0 : 540);
    return inicio || antes > 0 && Number(aviso) >= 1440 ? `-PT${antes}M` : 'PT540M';
  }

  function archivo() {
    const tz = zona();
    const ahora = enUTC(new Date());
    const version = Math.floor(Date.now() / 60000); // así una copia nueva reemplaza a la anterior
    const r = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi 2027//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Mi 2027', `X-WR-TIMEZONE:${tz}`, ...zonaHoraria(tz)];
    for (const c of lista()) {
      r.push('BEGIN:VEVENT', `UID:${c.uid}@mi-2027`, `DTSTAMP:${ahora}`, `SEQUENCE:${version}`, `SUMMARY:${escapar(c.titulo)}`);
      if (c.inicio) r.push(`DTSTART;TZID=${tz}:${local(c.inicio)}`, `DTEND;TZID=${tz}:${local(c.fin)}`);
      else r.push(`DTSTART;VALUE=DATE:${compacta(c.fecha)}`, `DTEND;VALUE=DATE:${compacta(masDias(c.fecha, 1))}`);
      if (c.regla) r.push(`RRULE:${reglaCompleta(c)}`);
      for (const f of c.excepto || []) r.push(c.inicio ? `EXDATE;TZID=${tz}:${local(momento(f, c.hora))}` : `EXDATE;VALUE=DATE:${compacta(f)}`);
      const detalle = [c.detalle, c.enlace].filter(Boolean).join('\n');
      if (detalle) r.push(`DESCRIPTION:${escapar(detalle)}`);
      if (c.enlace) r.push(`URL:${c.enlace}`);
      if (c.aviso) r.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(c.titulo)}`, `TRIGGER:${cuandoAvisar(c)}`, 'END:VALARM');
      r.push('END:VEVENT');
    }
    r.push('END:VCALENDAR');
    return `${r.map(doblar).join('\r\n')}\r\n`;
  }

  /* ---------- Uno por uno en Google Calendar ---------- */
  function enlaceGoogle(c) {
    const p = new URLSearchParams({
      action: 'TEMPLATE', text: c.titulo,
      dates: c.inicio ? `${local(c.inicio)}/${local(c.fin)}` : `${compacta(c.fecha)}/${compacta(masDias(c.fecha, 1))}`, ctz: zona(),
    });
    const detalle = [c.detalle, c.enlace].filter(Boolean).join('\n');
    if (detalle) p.set('details', detalle);
    if (c.regla) p.set('recur', `RRULE:${reglaCompleta(c)}`);
    return `https://calendar.google.com/calendar/render?${p}`;
  }
  // Sirve para saber si algo cambió después de agregarlo. El día de la serie avanza solo, así que no cuenta.
  const firma = (c) => [c.titulo, c.regla ? c.regla + c.hasta : c.fecha, c.inicio ? local(c.inicio).slice(9) : '', c.fin ? local(c.fin).slice(9) : ''].join('|');

  function pintar() {
    const cosas = lista();
    const n = cosas.length;
    $('#cal-cuenta').textContent = n ? `Se ${n === 1 ? 'enviará 1 cosa' : `enviarán ${n} cosas`}.` : 'No hay nada que enviar con lo que elegiste.';
    $('#cal-archivo').disabled = !n;
    $('#cal-uno').hidden = !n;
    $('#cal-sin-fin').hidden = !ajustes.clases || !datos.estado.universidad.materias.some((m) => m.clases.length && !m.fin);
    $('#cal-lista').replaceChildren(...cosas.slice(0, 60).map((c) => {
      const antes = ajustes.agregados[c.uid];
      const igual = antes === firma(c);
      const a = crear('a', { href: enlaceGoogle(c), target: '_blank', rel: 'noopener noreferrer', class: `boton ${antes ? 'boton-suave' : 'boton-fuerte'}`, 'aria-label': `Agregar ${c.titulo} a Google Calendar` },
        igual ? 'Agregado ✓' : antes ? 'Cambió ↗' : 'Agregar ↗');
      a.addEventListener('click', () => {
        ajustes.agregados[c.uid] = firma(c);
        guardar();
        setTimeout(pintar, 300); // cuando ya se abrió
      });
      const cuando = diaCorto.format(c.inicio || momento(c.fecha, '00:00'));
      const saltos = c.excepto?.length ? [crear('span', { class: 'nota' }, '. Los días que quitaste volverán a aparecer.')] : [];
      return crear('li', {}, crear('div', {}, crear('strong', {}, c.titulo),
        crear('span', { class: 'nota' }, `${c.regla ? 'Se repite desde el ' : ''}${cuando}${c.inicio ? `, ${local(c.inicio).slice(9, 11)}:${local(c.inicio).slice(11, 13)}` : ''}`), ...saltos), a);
    }));
  }

  for (const campo of $$('[data-cal]')) {
    const clave = campo.dataset.cal;
    if (campo.type === 'checkbox') campo.checked = ajustes[clave];
    else campo.value = ajustes[clave];
    campo.addEventListener('change', () => {
      ajustes[clave] = campo.type === 'checkbox' ? campo.checked : campo.value;
      guardar();
      pintar();
    });
  }
  for (const b of $$('[data-accion="calendario"]')) {
    b.addEventListener('click', () => {
      pintar();
      $('#cal-uno').open = /Android/.test(navigator.userAgent); // ahí es lo más seguro
      $('#ventana-calendario').showModal();
      $('#ventana-calendario').scrollTop = 0;
    });
  }
  $('#cal-archivo').addEventListener('click', async () => {
    const ok = await ui.entregarArchivo('mi-2027.ics', archivo(), 'text/calendar');
    if (!ok) return;
    $('#ventana-calendario').close();
    ui.avisar('Archivo listo. Ábrelo con tu calendario.');
  });

  return { archivo, lista, enlaceGoogle };
})();

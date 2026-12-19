/* Tarjetas de repaso: las que sabes vuelven cada vez más tarde; las que fallas, enseguida. */
window.Mi = window.Mi || {};

Mi.repaso = (() => {
  const { datos, led, ui, animacion } = Mi;
  const { $, crear, cambiar, reclamar } = ui;
  const uni = () => datos.estado.universidad;
  const ESPERAS = [0, 1, 3, 7, 14, 30]; // días hasta volver a verla, según cuántas veces seguidas la supiste
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const enDias = (n) => {
    const f = datos.fechaDelDia();
    return datos.clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + n));
  };
  const de = (materia) => uni().tarjetas.filter((t) => !materia || t.materia === materia);
  const tocan = (materia) => de(materia).filter((t) => t.toca <= datos.claveHoy());
  function refrescar() {
    Mi.universidad.pintar();
    Mi.hoy.pintar();
  }

  /* ---------- Cuándo vuelve cada tarjeta ---------- */
  // `como`: 'mal', 'costo' o 'bien'. Devuelve los cambios de la tarjeta.
  function siguiente({ caja }, como) {
    if (como === 'mal') return { caja: 0, toca: enDias(0) };
    if (como === 'costo') return { caja: Math.max(1, caja), toca: enDias(1) };
    const nueva = Math.min(ESPERAS.length - 1, caja + 1);
    return { caja: nueva, toca: enDias(ESPERAS[nueva]) };
  }

  /* ---------- Repasar ---------- */
  const sesion = $('#sesion');
  let cola = [];
  let total = 0;
  let falladas = new Set();
  let practica = false; // sin tarjetas para hoy: solo cuentan los fallos
  let vista = null;

  function empezar(materia) {
    const hoy = tocan(materia);
    practica = !hoy.length;
    cola = (practica ? de(materia) : hoy).map((t) => t.id).sort(() => Math.random() - 0.5);
    if (!cola.length) return;
    total = cola.length;
    falladas = new Set();
    mostrar();
    sesion.showModal();
    $('#sesion-ver').focus();
  }
  function mostrar() {
    vista = null;
    while (cola.length && !vista) vista = uni().tarjetas.find((t) => t.id === cola[0]) || (cola.shift(), total--, null);
    const fin = !vista;
    const hechas = total - new Set(cola).size;
    ui.llenar($('#sesion-barra'), total ? hechas / total : 1);
    $('#sesion-carta').hidden = fin;
    $('#sesion-fin').hidden = !fin;
    $('#sesion-salir').textContent = fin ? 'Listo' : 'Salir';
    $('#sesion-ver').hidden = fin;
    $('#sesion-respuestas').hidden = true;
    if (fin) {
      const bien = total - falladas.size;
      $('#sesion-cuenta').textContent = '¡Terminaste!';
      $('#sesion-fin').textContent = `Repasaste ${plural(total, 'tarjeta', 'tarjetas')} y supiste ${bien} a la primera.${falladas.size ? ' Las que fallaste volverán mañana.' : ''}`;
      animacion.premiar();
      $('#sesion-salir').focus();
      return;
    }
    const m = uni().materias.find((x) => x.id === vista.materia);
    $('#sesion-cuenta').textContent = `${hechas + 1} de ${total}${practica ? ' · práctica' : ''}`;
    const carta = $('#sesion-carta');
    carta.dataset.color = m?.color || '';
    $('#sesion-materia').textContent = m?.nombre || '';
    $('#sesion-frente').textContent = vista.frente;
    $('#sesion-dorso').textContent = vista.dorso;
    $('#sesion-dorso').hidden = true;
  }
  function girar() {
    if (!vista || !$('#sesion-dorso').hidden) return;
    $('#sesion-dorso').hidden = false;
    $('#sesion-ver').hidden = true;
    $('#sesion-respuestas').hidden = false;
    if (!practica) {
      for (const b of $('#sesion-respuestas').children) {
        const { toca } = siguiente(vista, b.value);
        const n = b.value === 'mal' ? 0 : ESPERAS.find((d) => enDias(d) === toca);
        b.querySelector('span').textContent = n === 0 ? 'hoy otra vez' : n === 1 ? 'mañana' : `en ${n} días`;
      }
    } else for (const b of $('#sesion-respuestas').children) b.querySelector('span').textContent = b.value === 'mal' ? 'otra vez' : 'seguir';
    if (animacion.activa) {
      $('#sesion-carta').animate([{ transform: 'perspective(900px) rotateX(-80deg)' }, { transform: 'perspective(900px) rotateX(0)' }], { duration: 380, easing: 'cubic-bezier(.2, 1.2, .4, 1)' });
    }
    $('#sesion-dorso').focus({ preventScroll: true });
  }
  function responder(como) {
    if (!vista || $('#sesion-dorso').hidden) return;
    const { id } = vista;
    const repetida = falladas.has(id);
    cola.shift();
    if (como === 'mal') {
      falladas.add(id);
      cola.push(id);
    } else if (!repetida) {
      animacion.vibrar(12);
    }
    if (!practica || como === 'mal' || repetida) {
      const nuevo = siguiente(vista, como);
      cambiar(() => { const t = uni().tarjetas.find((x) => x.id === id); if (t) Object.assign(t, nuevo); });
    }
    mostrar();
    if (vista) $('#sesion-ver').focus();
  }
  $('#sesion-ver').addEventListener('click', girar);
  for (const b of $('#sesion-respuestas').children) b.addEventListener('click', () => responder(b.value));
  sesion.addEventListener('keydown', (ev) => {
    const como = { 1: 'mal', 2: 'costo', 3: 'bien' }[ev.key];
    if (como) responder(como);
  });
  sesion.addEventListener('close', () => {
    if ($('#editor-tarjetas-repaso').open) pintarEditor();
    refrescar();
  });

  /* ---------- Crear y cambiar tarjetas ---------- */
  const editor = $('#editor-tarjetas-repaso');
  let materia = null;
  let editada = null;

  function abrir(m) {
    materia = m.id;
    $('#t-tarjetas-repaso').textContent = `Tarjetas de ${m.nombre}`;
    $('#varias').value = '';
    $('#caja-varias').open = false;
    limpiarCampos();
    pintarEditor();
    editor.showModal();
    editor.scrollTop = 0;
    $('#tarjeta-frente').focus();
  }
  function limpiarCampos() {
    editada = null;
    $('#tarjeta-frente').value = '';
    $('#tarjeta-dorso').value = '';
    $('#tarjeta-guardar').textContent = 'Agregar';
    $('#tarjeta-dejar').hidden = true;
  }
  function pintarEditor() {
    const suyas = de(materia);
    const hoy = tocan(materia).length;
    $('#repasar-estas').hidden = !suyas.length;
    $('#repasar-estas').textContent = hoy ? `Repasar ${hoy}` : 'Practicar';
    $('#tarjetas-cuenta').textContent = suyas.length ? `${plural(suyas.length, 'tarjeta', 'tarjetas')}${hoy ? `, ${hoy} para hoy` : ', ninguna para hoy'}.`
      : 'Escribe una pregunta y su respuesta. Las que sepas volverán cada vez más tarde; las que falles, enseguida.';
    $('#lista-tarjetas').replaceChildren(...[...suyas].reverse().map((t) => {
      const ver = crear('button', { type: 'button', class: 'tarjeta-ver', 'aria-label': `Cambiar: ${t.frente}` }, crear('strong', {}, t.frente), crear('span', { class: 'nota' }, t.dorso));
      ver.addEventListener('click', () => {
        editada = t.id;
        $('#tarjeta-frente').value = t.frente;
        $('#tarjeta-dorso').value = t.dorso;
        $('#tarjeta-guardar').textContent = 'Guardar cambio';
        $('#tarjeta-dejar').hidden = false;
        editor.scrollTo({ top: 0, behavior: animacion.activa ? 'smooth' : 'auto' });
        $('#tarjeta-frente').focus({ preventScroll: true });
      });
      const quitar = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `Quitar: ${t.frente}` }, '×');
      quitar.addEventListener('click', () => {
        if (editada === t.id) limpiarCampos();
        ui.quitar({ donde: (e) => e.universidad, clave: 'tarjetas', cuales: (x) => x.id === t.id, texto: 'Tarjeta quitada', pintar: () => { pintarEditor(); refrescar(); } });
        $('#tarjeta-frente').focus({ preventScroll: true });
      });
      return crear('li', {}, ver, quitar);
    }));
  }
  const nueva = (frente, dorso) => ({ id: datos.nuevoId(), materia, frente: frente.slice(0, 300), dorso: dorso.slice(0, 600), caja: 0, toca: datos.claveHoy() });
  const quedan = () => datos.TOPE_TARJETAS - uni().tarjetas.length;

  $('#tarjeta-guardar').addEventListener('click', () => {
    const [frente, dorso] = [$('#tarjeta-frente').value.trim(), $('#tarjeta-dorso').value.trim()];
    if (!frente) { reclamar($('#tarjeta-frente'), 'Escribe la pregunta.'); return; }
    if (!dorso) { reclamar($('#tarjeta-dorso'), 'Escribe la respuesta.'); return; }
    if (!editada && quedan() < 1) { ui.avisar(`Llegaste al máximo de ${datos.TOPE_TARJETAS} tarjetas.`); return; }
    cambiar((e) => {
      const t = e.universidad.tarjetas.find((x) => x.id === editada);
      if (t) Object.assign(t, { frente, dorso });
      else e.universidad.tarjetas.push(nueva(frente, dorso));
    });
    limpiarCampos();
    pintarEditor();
    refrescar();
    $('#tarjeta-frente').focus();
  });
  $('#tarjeta-dejar').addEventListener('click', () => { limpiarCampos(); $('#tarjeta-frente').focus(); });

  // Una por renglón: «pregunta ; respuesta», o dos columnas copiadas de una hoja de cálculo.
  $('#varias-agregar').addEventListener('click', () => {
    const renglones = $('#varias').value.split('\n').filter((r) => r.trim());
    const malos = [];
    const buenas = [];
    for (const r of renglones) {
      const corte = r.includes('\t') ? r.indexOf('\t') : r.indexOf(';');
      const [frente, dorso] = corte < 0 ? ['', ''] : [r.slice(0, corte).trim(), r.slice(corte + 1).trim()];
      if (frente && dorso) buenas.push([frente, dorso]);
      else malos.push(r);
    }
    if (!buenas.length) { reclamar($('#varias'), 'Escribe cada tarjeta así: pregunta ; respuesta'); return; }
    const caben = buenas.slice(0, Math.max(0, quedan()));
    cambiar((e) => { e.universidad.tarjetas.push(...caben.map(([f, d]) => nueva(f, d))); });
    // Lo que no se entendió se queda escrito para corregirlo.
    $('#varias').value = [...malos, ...buenas.slice(caben.length).map((b) => b.join(' ; '))].join('\n');
    pintarEditor();
    refrescar();
    ui.avisar(`${plural(caben.length, 'tarjeta agregada', 'tarjetas agregadas')}${malos.length ? `. ${plural(malos.length, 'renglón', 'renglones')} sin respuesta` : caben.length < buenas.length ? '. Llegaste al máximo' : ''}`);
  });
  $('#repasar-estas').addEventListener('click', () => empezar(materia));

  /* ---------- Bloque en Universidad y fila en Hoy ---------- */
  function pintar() {
    const todas = uni().tarjetas;
    $('#t-repaso').hidden = !todas.length;
    if (!todas.length) return;
    const n = tocan().length;
    led.pintar($('#repaso-numero'), String(n), plural(n, 'tarjeta', 'tarjetas'));
    const proxima = todas.map((t) => t.toca).sort()[0];
    const dias = Math.round((Date.UTC(...proxima.split('-').map((x, i) => x - (i === 1))) - Date.UTC(...datos.claveHoy().split('-').map((x, i) => x - (i === 1)))) / 86400000);
    $('#repaso-texto').textContent = n ? `${n === 1 ? 'tarjeta' : 'tarjetas'} para hoy` : `para hoy. Las próximas, ${dias === 1 ? 'mañana' : `en ${dias} días`}.`;
    $('#repasar').textContent = n ? 'Repasar' : 'Practicar igual';
    $('#repasar').className = `boton ${n ? 'boton-fuerte' : 'boton-suave'}`;
  }
  $('#repasar').addEventListener('click', () => empezar());
  function filasDe(clave) {
    const n = clave === datos.claveHoy() ? tocan().length : 0;
    if (!n) return [];
    const b = crear('button', { type: 'button', class: 'evento evento-uni' }, crear('span', { class: 'evento-hora' }, 'Repasar'), crear('span', {}, plural(n, 'tarjeta', 'tarjetas')));
    b.addEventListener('click', () => empezar());
    return [{ hora: '', li: crear('li', {}, b) }];
  }

  return { pintar, abrir, filasDe, empezar, siguiente, cuantas: (m) => de(m).length, paraHoy: (m) => tocan(m).length };
})();

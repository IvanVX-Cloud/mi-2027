/* Respaldo: exportar, importar, deshacer una importación y recordar cuándo toca hacer uno. */
window.Mi = window.Mi || {};

Mi.respaldo = (() => {
  const { datos, ui } = Mi;
  const { $, avisar } = ui;
  // Estas dos claves son de este aparato: no viajan dentro del respaldo.
  const CLAVE_FECHA = 'mi2027:respaldo';
  const CLAVE_ANTES = 'mi2027:antes-de-importar';
  const UN_DIA = 86400000;
  const CADA = 14; // días entre recordatorios
  const DIAS_PARA_DESHACER = 7;
  const fechaLarga = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });

  function leer(clave) {
    try {
      const x = JSON.parse(localStorage.getItem(clave));
      return x && typeof x === 'object' ? x : {};
    } catch { return {}; }
  }
  function escribir(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch { return false; }
  }
  const momento = (v) => (Number.isFinite(v) && v > 0 ? Math.min(v, Date.now()) : 0);
  const anotar = (cambios) => { escribir(CLAVE_FECHA, { ...leer(CLAVE_FECHA), ...cambios }); pintar(); };

  function exportar() {
    const url = URL.createObjectURL(new Blob([datos.exportar()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `mi-2027-respaldo-${datos.clave(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    anotar({ ultimo: Date.now(), espera: 0 });
    avisar('Respaldo creado. Búscalo en tus descargas.');
  }
  $('#exportar').addEventListener('click', exportar);
  $('#recordar-exportar').addEventListener('click', exportar);
  $('#recordar-luego').addEventListener('click', () => anotar({ espera: Date.now() + 3 * UN_DIA }));

  /* ---------- Importar ---------- */
  $('#importar').addEventListener('click', () => $('#archivo').click());
  $('#archivo').addEventListener('change', async (ev) => {
    const archivo = ev.target.files[0];
    if (!archivo) return;
    let nuevo;
    try {
      nuevo = datos.revisar(await archivo.text());
    } catch (error) {
      avisar(error.message);
      return;
    } finally {
      ev.target.value = ''; // permite elegir el mismo archivo otra vez
    }
    const fecha = new Date(nuevo.exportado).getTime() || 0;
    const si = await ui.confirmar({
      titulo: '¿Reemplazar tus datos?',
      detalle: `El respaldo${fecha ? ` del ${fechaLarga.format(fecha)}` : ''} reemplazará todo lo que tienes ahora en este aparato. Podrás deshacerlo durante ${DIAS_PARA_DESHACER} días.`,
      aceptar: 'Reemplazar',
    });
    if (!si) return;
    if (!escribir(CLAVE_ANTES, { fecha: Date.now(), copia: datos.exportar() })) {
      const seguir = await ui.confirmar({
        titulo: 'No hay espacio para deshacer',
        detalle: 'El navegador no pudo guardar una copia de lo que tienes ahora. Si sigues, no podrás recuperarlo.',
        aceptar: 'Seguir igual',
      });
      if (!seguir) return;
      localStorage.removeItem(CLAVE_ANTES); // una copia más vieja confundiría
    }
    const ok = datos.reemplazar(nuevo.datos);
    if (ok && fecha) anotar({ ultimo: momento(fecha), espera: 0 });
    Mi.pintarTodo();
    if (ok) avisar('Respaldo importado', copiaAnterior() && volver);
    else avisar('No se pudo guardar el respaldo. Tus datos siguen igual.');
  });

  /* ---------- Deshacer la importación ---------- */
  function copiaAnterior() {
    const { fecha, copia } = leer(CLAVE_ANTES);
    return typeof copia === 'string' && Date.now() - momento(fecha) < DIAS_PARA_DESHACER * UN_DIA ? { fecha, copia } : null;
  }
  function volver() {
    const anterior = copiaAnterior();
    if (!anterior) return;
    let ok = false;
    try { ok = datos.reemplazar(datos.revisar(anterior.copia).datos); } catch { /* copia dañada */ }
    if (ok) localStorage.removeItem(CLAVE_ANTES);
    Mi.pintarTodo();
    avisar(ok ? 'Tus datos anteriores están de vuelta' : 'No se pudo recuperar la copia anterior.');
  }
  $('#deshacer-importar').addEventListener('click', async () => {
    const anterior = copiaAnterior();
    if (!anterior) { pintar(); return; }
    const si = await ui.confirmar({
      titulo: '¿Volver a los datos anteriores?',
      detalle: `Volverás a lo que tenías el ${fechaLarga.format(anterior.fecha)}, antes de importar. Perderás lo que anotaste después.`,
      aceptar: 'Volver',
    });
    if (si) volver();
  });

  /* ---------- Recordatorio ---------- */
  function pintar() {
    const x = leer(CLAVE_FECHA);
    const ultimo = momento(x.ultimo);
    const hace = Math.floor((Date.now() - ultimo) / UN_DIA);
    const espera = x.espera > Date.now() && x.espera < Date.now() + 4 * UN_DIA;
    const toca = Object.keys(datos.estado.dias).length >= 5 && hace >= CADA && !espera;
    $('#aviso-respaldo').hidden = !toca;
    $('#texto-respaldo').textContent = ultimo ? `Tu último respaldo es de hace ${hace} días.` : 'Todavía no has guardado un respaldo de lo que anotas.';
    $('#ultimo-respaldo').textContent = ultimo ? `Último respaldo: ${fechaLarga.format(ultimo)}.` : 'Aún no has hecho ningún respaldo en este aparato.';
    $('#deshacer-importar').hidden = !copiaAnterior();
  }
  return { pintar };
})();

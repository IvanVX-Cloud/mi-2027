/* Qué tarjetas se ven en Hoy, en qué orden y cómo se reparten en la pantalla. */
window.Mi = window.Mi || {};

Mi.tarjetas = (() => {
  const { datos, ui } = Mi;
  const { $, crear, cambiar } = ui;
  const tablero = $('.tablero');
  const nombres = Object.fromEntries(datos.TARJETAS);
  const elemento = (id) => tablero.querySelector(`[data-tarjeta="${id}"]`);

  const COMPLETAS = ['tudia', 'universidad', 'energia'];
  const ANCHAS = ['sueno', 'ejercicio', 'rutina', 'rachas'];
  const LISTAS = ['tareas', 'gente', 'mente', 'proyectos'];
  const DE_HOY = ['universidad', 'tareas', 'proyectos', 'rachas']; // no dependen del día que se ve
  const EN_MINIMO = ['energia', 'sueno', 'agua'];

  // La fila tiene 20 partes. Devuelve cuántas ocupa cada tarjeta para que no queden huecos.
  function repartir(ids) {
    const partes = {};
    for (let i = 0; i < ids.length;) {
      let n = 0;
      while (n < 4 && LISTAS.includes(ids[i + n])) n++;
      if (n > 1) {
        for (let k = 0; k < n; k++) partes[ids[i + k]] = Math.floor(20 / n) + (k < 20 % n ? 1 : 0);
        i += n;
        continue;
      }
      const [a, b] = [ids[i], ids[i + 1]];
      if (COMPLETAS.includes(a) || !b || COMPLETAS.includes(b)) {
        partes[a] = 20;
        i++;
        continue;
      }
      const [anchaA, anchaB] = [ANCHAS.includes(a), ANCHAS.includes(b)];
      partes[a] = anchaA === anchaB ? 10 : anchaA ? 12 : 8;
      partes[b] = 20 - partes[a];
      i += 2;
    }
    return partes;
  }

  function acomodar() {
    const { tarjetas } = datos.estado;
    const minimo = $('[data-vista="hoy"]').classList.contains('minimo');
    const orden = tarjetas.map((t) => elemento(t.id));
    const actual = [...tablero.querySelectorAll('[data-tarjeta]')];
    if (orden.some((e, i) => e !== actual[i])) tablero.prepend(...orden);

    const seVe = ({ id, ver }) => ver && (id !== 'universidad' || Mi.universidad.hayUrgentes()) && (datos.viendoHoy() || !DE_HOY.includes(id)) && (!minimo || EN_MINIMO.includes(id));
    const visibles = tarjetas.filter(seVe).map((t) => t.id);
    const partes = repartir(visibles);
    for (const { id } of tarjetas) {
      const e = elemento(id);
      e.hidden = !visibles.includes(id);
      e.style.setProperty('--partes', partes[id] || 20);
    }
    $('#sin-tarjetas').hidden = visibles.length > 0 || minimo;
  }

  /* ---------- Ventana para elegirlas ---------- */
  function guardar(fn) {
    cambiar((e) => fn(e.tarjetas));
    pintarLista();
    Mi.hoy.pintar();
  }
  function pintarLista() {
    const { tarjetas } = datos.estado;
    $('#orden-tarjetas').replaceChildren(...tarjetas.map((t, i) => {
      const caja = crear('input', { type: 'checkbox', 'data-foco': `${t.id}|ver` });
      caja.checked = t.ver;
      caja.addEventListener('change', () => {
        guardar((lista) => { lista[i].ver = caja.checked; });
        enfocar(`${t.id}|ver`);
      });
      const mover = (hacia, signo, texto) => {
        const b = crear('button', { type: 'button', class: 'boton boton-suave redondo', 'aria-label': `${texto} ${nombres[t.id]}`, 'data-foco': `${t.id}|${hacia}` }, signo);
        b.disabled = !tarjetas[i + hacia];
        b.addEventListener('click', () => {
          guardar((lista) => { [lista[i], lista[i + hacia]] = [lista[i + hacia], lista[i]]; });
          enfocar(`${t.id}|${hacia}`, `${t.id}|${-hacia}`);
        });
        return b;
      };
      return crear('li', {}, crear('label', { class: 'marca-item' }, caja, crear('span', {}, nombres[t.id])),
        crear('div', { class: 'flechas' }, mover(-1, '↑', 'Subir'), mover(1, '↓', 'Bajar')));
    }));
  }
  // El foco acompaña a la tarjeta que se movió.
  function enfocar(...claves) {
    const b = claves.map((c) => $(`#orden-tarjetas [data-foco="${c}"]`)).find((e) => e && !e.disabled);
    b?.focus({ preventScroll: true });
    b?.closest('li').scrollIntoView({ block: 'nearest' });
  }
  $('#personalizar').addEventListener('click', () => {
    pintarLista();
    $('#editor-tarjetas').showModal();
    $('#editor-tarjetas').scrollTop = 0;
  });
  $('#tarjetas-original').addEventListener('click', () => {
    cambiar((e) => { e.tarjetas = datos.TARJETAS.map(([id]) => ({ id, ver: true })); });
    pintarLista();
    Mi.hoy.pintar();
  });

  return { acomodar };
})();

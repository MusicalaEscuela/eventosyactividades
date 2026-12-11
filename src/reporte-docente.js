import { normalizarNombre } from './docentes-model.js';
import { formatWorkTime, getWorkMinutes } from './obras-duracion.js';
import { workCredit } from './repertorio.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const name = row => row.estudianteGrupo || row.estudiante || row.nombreLibre || row.nombre || 'Sin nombre';
const number = value => value == null || value === '' ? 'Por definir' : Number(value).toLocaleString('es-CO');
const cancelledStatus = value => ['cancelado', 'cancelada'].includes(normalizarNombre(value));
export const isReportCancelled = row => cancelledStatus(row?.estado) || cancelledStatus(row?.estadoAsistencia);

function dateLabel(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || 'Fecha por definir';
  const date = new Date(iso + 'T12:00:00Z');
  return Number.isNaN(date.valueOf()) ? iso : new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

function table(headers, widths, body) {
  return `<table><colgroup>${widths.map(width => `<col style="width:${width}%">`).join('')}</colgroup><thead><tr>${headers.map(heading => `<th scope="col">${esc(heading)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

function scoreLabel(scores, participant, work) {
  if (scores === null) return 'Por verificar';
  const key = normalizarNombre(work);
  return scores.some(score => (!score.participanteId || score.participanteId === participant.id) && normalizarNombre(score.obra) === key)
    ? 'Archivo asociado' : 'Sin archivo asociado';
}

function guests(row) {
  if (row.tieneInvitados === false) return '0';
  if (row.invitadosCantidad == null || String(row.invitadosCantidad).trim() === '') return row.tieneInvitados ? 'Por definir' : 'Sin dato';
  const quantity = Number(row.invitadosCantidad);
  return Number.isSafeInteger(quantity) && quantity >= 0 ? number(quantity) : 'Por verificar';
}

export function renderTeacherReport({ event, participants = [], presentations = [], program = null, scores = null, attendance = {} }) {
  const title = (event.titulo || 'Evento sin título').replace(/^\p{Extended_Pictographic}[\uFE0F\s]*/u, '');
  const header = `<header><p class="brand">Musicala</p><h1>${esc(title)}</h1>`;
  if (isReportCancelled(event)) return `${header}<p class="cancelled">Cancelado</p></header>`;

  const active = presentations.filter(({ row }) => !isReportCancelled(row));
  const pending = attendance.pendientes || {};
  const stats = [
    ['Presentaciones activas', active.length],
    ['Invitados confirmados', attendance.invitadosRegistrados],
    ['Invitados por confirmar', pending.invitados],
    ['Sillas por preparar', attendance.sillasTotal]
  ];
  const roster = [...participants].sort((a, b) => Number(isReportCancelled(a)) - Number(isReportCancelled(b)) || name(a).localeCompare(name(b), 'es'));
  const rosterRows = roster.map(row => isReportCancelled(row)
    ? `<tr><th scope="row">${esc(name(row))}</th><td colspan="3" class="cancelled">Cancelado</td></tr>`
    : `<tr><th scope="row">${esc(name(row))}</th><td>${esc(row.estado || 'Pendiente')}</td><td>${esc(row.invitacionEstado || 'Pendiente')}</td><td>${esc(guests(row))}</td></tr>`).join('');

  const presentationRows = active.map(({ row, works }) => {
    const content = works.length ? works.map(work => {
      const credit = workCredit(row, work);
      const minutes = getWorkMinutes(row, work);
      const score = !row.areaArtisticaId || row.areaArtisticaId === 'musica' ? scoreLabel(scores, row, work) : '';
      return `<div class="work"><strong>${esc(credit.titulo)}</strong>${credit.artista ? ` · ${esc(credit.artista)}` : ''}<small>${minutes == null ? 'Duración por definir' : esc(formatWorkTime(minutes)) + ' min:seg'}${score ? ' · ' + esc(score) : ''}</small></div>`;
    }).join('') : '<span class="muted">Repertorio por definir</span>';
    const details = [row.docente, row.bloque, row.recursos].filter(Boolean).map(value => `<small>${esc(value)}</small>`).join('');
    return `<tr><th scope="row">${esc(name(row))}${details}</th><td>${content}</td></tr>`;
  }).join('');

  return `${header}<p class="subtitle">Preparación docente</p><p class="event-info">${esc(dateLabel(event.fechaInicio))} · ${esc(event.horaInicio || 'Hora por definir')} · ${esc(event.lugar || 'Lugar por definir')}</p></header>
    <dl class="stats">${stats.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(number(value))}</dd></div>`).join('')}</dl>
    <p class="muted">${esc(number(attendance.totalPersonas))} personas confirmadas · ${esc(number(pending.personas))} personas por confirmar${attendance.sillasModo === 'manual' ? ' · Sillas ajustadas manualmente' : ''}</p>
    <section><h2>Presentaciones y partituras</h2>
    ${presentationRows ? table(['Estudiante / grupo', 'Obras y preparación'], [34, 66], presentationRows) : '<p>No hay presentaciones activas registradas.</p>'}</section>
    <section><h2>Invitaciones y asistentes</h2>
    ${rosterRows ? '<p class="muted">Los invitados de la tabla son las cantidades de cada inscripción. Usa el resumen para preparar el aforo.</p>' + table(['Estudiante / grupo', 'Participación', 'Invitación', 'Invitados anotados'], [40, 20, 20, 20], rosterRows) : '<p>No hay inscripciones registradas.</p>'}</section>
    <section><h2>Minuto a minuto</h2>
    ${program?.length ? table(['Día y hora', 'Momento', 'Encargado'], [22, 52, 26], program.map(row => isReportCancelled(row)
      ? `<tr><th scope="row" colspan="2">${esc(row.item || name(row))}</th><td class="cancelled">Cancelado</td></tr>`
      : `<tr><td>${esc(row.time)}</td><th scope="row">${esc(row.item || name(row))}</th><td>${esc(row.encargado || 'Por definir')}</td></tr>`).join('')) : `<p>${program === null ? 'Programación por verificar.' : 'Todavía no hay momentos programados.'}</p>`}</section>`;
}

export function printTeacherReport(context) {
  const win = window.open('', '_blank');
  if (!win) return false;
  const css = new URL('./reporte-docente.css?v=20261211', import.meta.url).href;
  win.document.open();
  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(context.event.titulo || 'Evento')} · PDF para docentes</title></head><body><main>${renderTeacherReport(context)}</main></body></html>`);
  win.document.close();
  fetch(css).then(response => {
    if (!response.ok) throw new Error('No se pudo cargar la hoja de estilos.');
    return response.text();
  }).then(styles => {
    if (win.closed) return;
    const stylesheet = win.document.createElement('style');
    stylesheet.textContent = styles;
    win.document.head.append(stylesheet);
    win.focus();
    win.print();
  }).catch(() => {
    if (win.closed) return;
    const warning = win.document.createElement('p');
    warning.textContent = 'No se pudo cargar el formato del PDF. Cierra esta ventana y vuelve a abrir el reporte.';
    win.document.body.prepend(warning);
  });
  return true;
}

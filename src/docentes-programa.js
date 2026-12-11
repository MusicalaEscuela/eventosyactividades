import { buildPresentationCatalogue } from './ensambles-model.js?v=20261211-instrumentos';
import { getParticipantWorks } from './programacion-model.js?v=20261028-apoyo-2';
import { normalizarNombre } from './docentes-model.js';

const excluded = new Set(['cancelado', 'cancelada', 'no realizado', 'no asistira', 'no asiste', 'no disponible', 'rechazado', 'rechazada']);

export function buildTeacherProgramme(event, participants, fichas) {
  if (excluded.has(normalizarNombre(event.estado))) return [];
  const reviewed = new Set(fichas.filter(ficha => ficha.estado === 'Confirmado' && !ficha.revocada)
    .flatMap(ficha => Object.values(ficha.confirmaciones || {})));
  const eligible = participants.filter(row => ![row.estado, row.estadoAsistencia, row.invitacionEstado].some(value => excluded.has(normalizarNombre(value))));
  const order = new Map((event.setlist?.orden || []).map((id, i) => [id, i + 1]));
  return buildPresentationCatalogue(eligible.map(row => ({ ...row, eventoId: event.id, eventId: event.id })))
    .filter(row => reviewed.has(row.id) || ['confirmado', 'confirmada', 'realizado'].includes(normalizarNombre(row.estado))
      || ['confirmado', 'confirmada'].includes(normalizarNombre(row.estadoAsistencia)) || normalizarNombre(row.invitacionEstado) === 'aceptada')
    .map(row => {
      const workOrder = new Map((event.setlist?.obras?.[row.id] || []).map((work, i) => [work, i]));
      return {
        nombre: String(row.estudianteGrupo || 'Sin nombre'),
        obras: [...getParticipantWorks(row)].sort((a, b) => (workOrder.get(a) ?? Infinity) - (workOrder.get(b) ?? Infinity)),
        turno: order.get(row.id) ?? null
      };
    })
    .sort((a, b) => (a.turno ?? Infinity) - (b.turno ?? Infinity) || a.nombre.localeCompare(b.nombre, 'es'));
}

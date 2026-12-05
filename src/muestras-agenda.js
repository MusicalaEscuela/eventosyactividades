import { eventTitle, isShowcase } from "./evento-titulo.js";

const dateFormat = new Intl.DateTimeFormat("es-CO", {
  weekday: "long", day: "numeric", month: "long", timeZone: "UTC"
});
const monthFormat = new Intl.DateTimeFormat("es-CO", { month: "long", timeZone: "UTC" });
const dateValue = value => new Date(value + "T00:00:00Z");
const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(dateValue(value).getTime()) && dateValue(value).toISOString().slice(0, 10) === value;
const capitalize = value => value.charAt(0).toUpperCase() + value.slice(1);
const dayLabel = value => capitalize(dateFormat.format(dateValue(value)));

function rangeLabel(start, end) {
  const [year, month, day] = start.split("-");
  const [endYear, endMonth, endDay] = end.split("-");
  const firstMonth = monthFormat.format(dateValue(start));
  const lastMonth = monthFormat.format(dateValue(end));
  if (start === end) return `${Number(day)} de ${firstMonth} de ${year}`;
  if (year !== endYear) return `Del ${Number(day)} de ${firstMonth} de ${year} al ${Number(endDay)} de ${lastMonth} de ${endYear}`;
  const firstDay = month === endMonth ? Number(day) : `${Number(day)} de ${firstMonth}`;
  return `Del ${firstDay} al ${Number(endDay)} de ${lastMonth} de ${endYear}`;
}

export function muestrasAgenda(selected, events) {
  const cycle = selected.sistemaAnual;
  const byCycle = cycle?.anio != null && cycle.cicloId != null;
  const month = validDate(selected.fechaInicio) ? selected.fechaInicio.slice(0, 7) : "";
  const inCycle = annual => byCycle && String(annual?.anio) === String(cycle.anio)
    && String(annual?.cicloId) === String(cycle.cicloId) && !!annual?.jornadaId;
  const months = new Set([month, ...events.filter(event => inCycle(event.sistemaAnual)
    && validDate(event.fechaInicio)).map(event => event.fechaInicio.slice(0, 7))]);
  const items = events.filter(event => {
    if (!isShowcase(event) || !validDate(event.fechaInicio) || ["Archivado", "No realizado"].includes(event.estado)) return false;
    const annual = event.sistemaAnual;
    if (annual?.cicloId) return byCycle ? inCycle(annual) : !!annual.jornadaId && months.has(event.fechaInicio.slice(0, 7));
    return months.has(event.fechaInicio.slice(0, 7));
  }).map(event => {
    const start = event.fechaInicio;
    const label = String(event.titulo || "Muestra de proceso")
      .replace(/^(.*?)Muestra[^·]*·\s*/iu, "$1")
      .replace(/^(\P{L}*)Muestra de proceso de\s+/iu, "$1").trim();
    const title = eventTitle(event, label);
    return { start, title, time: event.horaInicio || "" };
  });
  items.sort((a, b) => a.start.localeCompare(b.start)
    || (a.time || "99:99").localeCompare(b.time || "99:99")
    || a.title.localeCompare(b.title, "es-CO", { ignorePunctuation: true }));
  if (!items.length) return null;

  const days = [];
  for (const item of items) {
    if (days.at(-1)?.date !== item.start) {
      days.push({ date: item.start, label: dayLabel(item.start), items: [] });
    }
    days.at(-1).items.push(item);
  }
  const range = rangeLabel(items[0].start, items.at(-1).start);
  const title = "Agenda de muestras";
  const text = [
    `${title} · Musicala\n${range}`,
    ...days.map(day => [
      day.label,
      ...day.items.map(item => `• ${[item.time, item.title].filter(Boolean).join(" · ")}`)
    ].join("\n"))
  ].join("\n\n");
  return { title, range, days, text };
}

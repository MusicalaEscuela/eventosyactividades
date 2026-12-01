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
  const items = events.filter(event => {
    if (event.tipo !== "Muestra de proceso" || ["Archivado", "No realizado"].includes(event.estado)) return false;
    const annual = event.sistemaAnual;
    if (byCycle) {
      return String(annual?.anio) === String(cycle.anio)
        && String(annual?.cicloId) === String(cycle.cicloId) && !!annual?.jornadaId;
    }
    return !!month && validDate(event.fechaInicio) && event.fechaInicio.startsWith(month)
      && (!annual?.cicloId || !!annual.jornadaId);
  }).filter(event => validDate(event.fechaInicio)).map(event => {
    const start = event.fechaInicio;
    const end = validDate(event.fechaFin) && event.fechaFin > start ? event.fechaFin : start;
    const title = String(event.titulo || "Muestra de proceso").replace(/^(.*?)Muestra[^·]*·\s*/iu, "$1").trim();
    return {
      start, end, title, time: event.horaInicio || "",
      until: end === start ? "" : `Hasta el ${rangeLabel(end, end)}`
    };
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
  const end = items.reduce((latest, item) => item.end > latest ? item.end : latest, items[0].end);
  const range = rangeLabel(items[0].start, end);
  const title = "Agenda de muestras";
  const text = [
    `${title} · Musicala\n${range}`,
    ...days.map(day => [
      day.label,
      ...day.items.map(item => `• ${[item.time, item.title, item.until].filter(Boolean).join(" · ")}`)
    ].join("\n"))
  ].join("\n\n");
  return { title, range, days, text };
}

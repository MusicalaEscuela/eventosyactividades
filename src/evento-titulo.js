const prefix = /^\p{Extended_Pictographic}/u;
const showcaseTitle = /^(?:\P{L}*)muestras?\b/iu;

export function isShowcase(event) {
  return event.tipo === "Muestra de proceso" || showcaseTitle.test(event.titulo || "");
}

export function eventTitle(event, title = event.titulo || "Evento sin título") {
  const label = title.trim();
  if (prefix.test(label)) return label;
  const name = (event.titulo || label).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const categories = [
    [/\bmusicalitos\b/, "🎶"], [/\b(canto|voz)\b/, "🎤"], [/\b(guitarra|cuerdas pulsadas)\b/, "🎸"],
    [/\b(violin|cello|violonchelo|cuerdas frotadas)\b/, "🎻"], [/\b(piano|teclas)\b/, "🎹"],
    [/\b(bateria|percusion)\b/, "🥁"], [/\bensambles?\b/, "🎶"], [/\bteatro\b/, "🎭"],
    [/\bdanza\b/, "💃"], [/\bartes plasticas\b/, "🎨"]
  ];
  const icon = categories.find(([pattern]) => pattern.test(name))?.[1]
    || (isShowcase(event) ? "🎭" : ({
      "Musicala Fest": "🎉", "Open Day": "🚪", Ensayo: "🎼", "Actividad interna": "📋"
    })[event.tipo] || "📅");
  return `${icon} ${label}`;
}

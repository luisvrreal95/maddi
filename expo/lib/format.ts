/** "11000" → "11,000": thousands grouped the way prices are written in Mexico. */
export function groupThousands(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatPrice(value: number): string {
  return `$${groupThousands(value)}`;
}

/** "10.10" → "10.1", "5.00" → "5". */
export function formatMeters(value: number): string {
  return Number(value.toFixed(2)).toString();
}

const typeLabels: Record<string, string> = {
  espectacular: "Espectacular",
  pantalla_digital: "Pantalla digital",
  mural: "Mural",
  valla: "Valla",
  mupi: "Mupi",
  puente_peatonal: "Puente peatonal",
  parabus: "Parabús",
  totem: "Tótem",
};

const illuminationLabels: Record<string, string> = {
  iluminado: "Iluminado",
  no_iluminado: "Sin iluminación",
  sin_iluminacion: "Sin iluminación",
  ninguna: "Sin iluminación",
};

function humanize(value: string): string {
  const words = value.replace(/_/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Otro";
}

export function typeLabel(type: string): string {
  return typeLabels[type] ?? humanize(type);
}

export function illuminationLabel(illumination: string): string {
  return illuminationLabels[illumination] ?? humanize(illumination);
}

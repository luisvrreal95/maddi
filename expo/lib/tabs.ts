import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

// The app's places, defined once for the phone tab bar and the Quick view bar.
export const tabs: AppTab[] = [
  { name: "index", title: "Explorar", sf: { default: "magnifyingglass", selected: "magnifyingglass" }, md: "search", web: "search" },
  { name: "favorites", title: "Favoritos", sf: { default: "heart", selected: "heart.fill" }, md: "favorite", web: "favorite" },
  { name: "bookings", title: "Reservas", sf: { default: "calendar", selected: "calendar" }, md: "calendar_today", web: "calendar_today" },
  { name: "messages", title: "Mensajes", sf: { default: "bubble", selected: "bubble.fill" }, md: "chat_bubble", web: "chat_bubble" },
  { name: "account", title: "Cuenta", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = "#9bff43";
export const accentTint = "#1f2e25";

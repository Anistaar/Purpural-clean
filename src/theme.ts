export function autoThemeByHour() {
  const hour = new Date().getHours();
  const night = (hour >= 20 || hour < 6);
  document.documentElement.setAttribute("data-theme", night ? "night" : "auto");
}
export function toggleTheme() {
  const html = document.documentElement;
  html.setAttribute("data-theme", (html.getAttribute("data-theme") || "auto") === "night" ? "auto" : "night");
}

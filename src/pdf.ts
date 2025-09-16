export function normalizePdf(url: string): string {
  if (!url) return "";
  // URL absolute (http/https)
  if (/^https?:\/\//i.test(url)) return url;
  // Chemin absolu déjà correct
  if (url.startsWith("/")) return url;

  // Fichier simple => on le cherche dans /assets/pdfs/
  let name = url.trim();
  if (!/\.pdf$/i.test(name)) name += ".pdf";
  return `/assets/pdfs/${name}`;
}

export function openPdf(url: string) {
  const final = normalizePdf(url);
  if (!final) { alert("Aucun PDF associé."); return; }
  const w = window.open(final, "_blank", "noopener,noreferrer");
  if (!w) alert("Le navigateur a bloqué l’ouverture du nouvel onglet.");
}

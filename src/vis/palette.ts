export function categoryBaseColor(cat = ""): string {
  const key = cat.trim().toLowerCase();
  switch (key) {
    case "histoire": return "#9b7e56";
    case "psycho": return "#5fa8d3";
    case "finance": return "#7fb069";
    case "littérature":
    case "litterature": return "#c68aee";
    case "tech": return "#ffb84d";
    default: return "#d0a85c"; // sable chic par défaut
  }
}

export function tintByStatus(hex: string, status: "todo" | "reading" | "done"): string {
  const c = hexToHsl(hex);
  if (status === "reading") c.s = Math.min(100, c.s + 12);
  if (status === "done") { c.h = (c.h + 8) % 360; c.l = Math.min(90, c.l + 6); }
  if (status === "todo") { c.l = Math.max(20, c.l - 4); }
  return hslToHex(c.h, c.s, c.l);
}

function hexToHsl(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const rr = r/255, gg = g/255, bb = b/255;
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    switch(max) {
      case rr: h = (gg - bb) / d + (gg < bb ? 6 : 0); break;
      case gg: h = (bb - rr) / d + 2; break;
      case bb: h = (rr - gg) / d + 4; break;
    }
    h *= 60;
  }
  return { h, s: s*100, l: l*100 };
}
function hslToHex(h: number, s: number, l: number) {
  s/=100; l/=100;
  const k = (n: number) => (n + h/30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n)-3, Math.min(9-k(n), 1)));
  const toHex = (x: number) => Math.round(255*x).toString(16).padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}
function hexToRgb(hex: string) {
  const m = hex.replace("#",""); const n = parseInt(m, 16);
  return { r: (n>>16)&255, g: (n>>8)&255, b: n&255 };
}

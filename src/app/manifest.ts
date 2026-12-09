import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "HABITPRO",
    short_name: "HABITPRO",
    description: "A tua disciplina constrói o teu futuro.",
    lang: "pt-AO",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f9fafb",
    theme_color: "#185e39",
    categories: ["productivity", "lifestyle", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hoje", url: "/painel" },
      { name: "Novo hábito", url: "/habitos/novo" },
      { name: "Modo foco", url: "/foco" },
    ],
  };
}

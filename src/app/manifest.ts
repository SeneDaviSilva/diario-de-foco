import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Diário de Foco",
    short_name: "Diário de Foco",
    description:
      "Diário de estudos com Pomodoro, organização de matérias e tarefas e acompanhamento do seu progresso.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#FAF8F4",
    theme_color: "#C83E29",
    lang: "pt-BR",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Começar a focar",
        short_name: "Foco",
        description: "Abrir o Pomodoro diretamente",
        url: "/foco",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Tarefas",
        short_name: "Tarefas",
        description: "Ver lista e quadro Kanban de tarefas",
        url: "/tarefas",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Diário",
        short_name: "Diário",
        description: "Revisar sessões de estudo por dia",
        url: "/diario",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}

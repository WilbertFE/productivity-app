import type { MetadataRoute } from "next";

/** Lets the app be added to a Home Screen, which iPhones require for notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Productivity App",
    short_name: "Productivity",
    description: "A personal app for tracking and organising my days.",
    start_url: "/today",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6d28d9",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

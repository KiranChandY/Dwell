import type { MetadataRoute } from "next";

/** Install Dwell as an app: its own icon, opening full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Dwell",
    short_name: "Dwell",
    description: "Pray and read the Bible together, in small invite-only rooms.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F3E0CF",
    theme_color: "#F3E0CF",
    categories: ["lifestyle", "social", "books"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Create a room", url: "/#create", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}

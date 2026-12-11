import type { MetadataRoute } from "next";

// Lets family members "Add to Home Screen" so the app opens full-screen like a native one.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Diaz Finance",
    short_name: "Diaz Finance",
    description: "Private household finance tracking for the family.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#1c1b18",
    theme_color: "#1c1b18",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}

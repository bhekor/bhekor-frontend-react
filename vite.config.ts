import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import laravel from "laravel-vite-plugin";
import defaultTheme from "tailwindcss/defaultTheme";
import animate from "tailwindcss-animate";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
import path from "node:path";
import { existsSync } from "node:fs";

// Resolve all browser dependencies from this frontend's installation.
export default defineConfig(({ mode }) => ({
  build: { emptyOutDir: true },
  envDir: "../backend-php",
  server: {
    fs: { allow: [path.resolve("."), path.resolve("../../packages/admin-core/src")].filter(existsSync) },
  },
  plugins: [
    react(),
    ...(mode === "test"
      ? []
      : [
          laravel({
            input: ["resources/js/app.tsx", "resources/css/dashboard-shortcut.css"],
            publicDirectory: "../backend-php/public",
            buildDirectory: "build-react",
            hotFile: "../backend-php/public/react.hot",
            refresh: ["../backend-php/resources/views/app.blade.php"],
          }),
        ]),
  ],
  resolve: {
    alias: {
      "@fonts": path.resolve("resources/data/google-fonts.json"),
      "@": path.resolve("resources/js"),
      "@core": path.resolve("../../packages/admin-core/src"),
    },
    dedupe: ["react", "react-dom", "@inertiajs/core", "@inertiajs/react"],
  },
  css: {
    postcss: {
      plugins: [
        tailwind({
          plugins: [animate],
          theme: {
            extend: {
              fontFamily: {
                sans: ["Manrope", ...defaultTheme.fontFamily.sans],
              },
              borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
              },
              colors: {
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                card: {
                  DEFAULT: "hsl(var(--card))",
                  foreground: "hsl(var(--card-foreground))",
                },
                popover: {
                  DEFAULT: "hsl(var(--popover))",
                  foreground: "hsl(var(--popover-foreground))",
                },
                primary: {
                  DEFAULT: "hsl(var(--primary))",
                  foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                  DEFAULT: "hsl(var(--secondary))",
                  foreground: "hsl(var(--secondary-foreground))",
                },
                muted: {
                  DEFAULT: "hsl(var(--muted))",
                  foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                  DEFAULT: "hsl(var(--accent))",
                  foreground: "hsl(var(--accent-foreground))",
                },
                destructive: {
                  DEFAULT: "hsl(var(--destructive))",
                  foreground: "hsl(var(--destructive-foreground))",
                },
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                chart: {
                  1: "hsl(var(--chart-1))",
                  2: "hsl(var(--chart-2))",
                  3: "hsl(var(--chart-3))",
                  4: "hsl(var(--chart-4))",
                  5: "hsl(var(--chart-5))",
                },
                sidebar: {
                  DEFAULT: "hsl(var(--sidebar-background))",
                  foreground: "hsl(var(--sidebar-foreground))",
                  primary: "hsl(var(--sidebar-primary))",
                  "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
                  accent: "hsl(var(--sidebar-accent))",
                  "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
                  border: "hsl(var(--sidebar-border))",
                  ring: "hsl(var(--sidebar-ring))",
                },
              },
            },
          },
          darkMode: "class",
          content: ["./resources/js/**/*.tsx", "../../packages/admin-core/src/notifications/ui/**/*.ts"],
        }),
        autoprefixer(),
      ],
    },
  },
}));

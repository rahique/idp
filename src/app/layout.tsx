import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { APP_NAME } from "@/config/navigation";
import { AppProviders } from "@/providers/app-providers";
import "@/styles/globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Live temperature, door and shelf monitoring for ESP32-connected boxes.",
};

/**
 * Applies the saved theme before first paint so dark mode doesn't flash.
 * Key must match THEME_STORAGE_KEY in theme-toggle.tsx (a client module, so its
 * constants can't be imported into this Server Component).
 */
const THEME_STORAGE_KEY = "boardui:theme";
const themeScript = `try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full bg-background-full text-text-primary">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

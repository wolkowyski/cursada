import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import { StorageWarning } from "@/components/StorageWarning";
import "./globals.css";

// Atkinson Hyperlegible was drawn for low-vision readers: distinct letterforms for long lists of dates.
const atkinson = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// Bricolage Grotesque gives the headings and the countdown numbers some character.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["700", "800"],
});

export const metadata: Metadata = {
  title: { default: "Cursada", template: "%s · Cursada" },
  description: "Tu cuatrimestre en una sola agenda, armada a partir de los programas de tus materias.",
};

export const viewport: Viewport = { themeColor: "#1d3c8f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${atkinson.variable} ${bricolage.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-paper focus:p-2"
        >
          Ir al contenido
        </a>
        <nav aria-label="Principal" className="border-b-2 border-ink bg-paper">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="font-display text-2xl font-extrabold tracking-tight no-underline">
              Cursada
            </Link>
            <Link href="/acerca" className="btn-quiet">
              Cómo funciona
            </Link>
          </div>
        </nav>
        <StorageWarning />
        {children}
        <footer className="mt-auto border-t-2 border-ink bg-paper">
          <p className="mx-auto w-full max-w-6xl px-4 py-4 text-sm text-graphite">
            Tus materias quedan guardadas solo en este navegador.
          </p>
        </footer>
      </body>
    </html>
  );
}

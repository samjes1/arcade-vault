import type { Metadata } from "next";
import { Courier_Prime, JetBrains_Mono, Press_Start_2P } from "next/font/google";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { UserProvider } from "@/components/user-provider";
import "./globals.css";

const pressStart = Press_Start_2P({
  variable: "--font-press-start",
  weight: "400",
  subsets: ["latin"],
  // sin fallback métrico (en las 3 fuentes): glifos que la fuente no tiene (♥, ▲)
  // caen a la misma cadena de fuentes que el template
  adjustFontFallback: false,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  adjustFontFallback: false,
});

const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  weight: ["400", "700"],
  subsets: ["latin"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Arcade Vault · Portal Retro",
  description: "Juega online y compite por el mayor puntaje",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${pressStart.variable} ${jetbrainsMono.variable} ${courierPrime.variable}`}>
      <body>
        <div className="av-bg" aria-hidden />
        <div className="av-noise" aria-hidden />
        <UserProvider>
          <div className="av-root">
            <Nav />
            <main className="av-main">{children}</main>
            <Footer />
          </div>
        </UserProvider>
      </body>
    </html>
  );
}

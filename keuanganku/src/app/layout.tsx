import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito, Geist_Mono } from "next/font/google";
import "./globals.css";

// Pasangan font terkunci di DESIGN.md: Gabarito untuk judul dan angka utama, Figtree untuk teks.
const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Keuanganku",
  description: "Pencatatan keuangan pribadi dengan sinkronisasi email bank & e-wallet.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0a4a35",
};

// Set class tema sebelum halaman tampil (mencegah kedip putih di dark mode).
const themeScript = `(function(){try{var t=localStorage.getItem('kk_theme')||'dark';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${gabarito.variable} ${figtree.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

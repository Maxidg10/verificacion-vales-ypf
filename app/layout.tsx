import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Control de Vales | YPF San Cristóbal",
  description: "Sistema interno de gestión de vales de combustible.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}

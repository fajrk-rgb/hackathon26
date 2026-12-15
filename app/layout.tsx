import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/fraunces/standard.css";
import "@fontsource-variable/fraunces/standard-italic.css";
import "./globals.css";
import "./theme.css";
import "./motion.css";
export const metadata = {
  icons: { icon: "/icon.svg" },
  title: "ShifaCare · Saathi AI",
  description: "Your appointment, on your terms.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

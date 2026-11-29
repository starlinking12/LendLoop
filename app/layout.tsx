import type { Metadata } from "next";
import Script from "next/script";
import { AppProviders } from "@/components/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "LendLoop | Neighborhood tool lending",
  description:
    "Borrow what you need and lend what you don’t with LendLoop, a neighborhood tool-lending board.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap"
        />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
        <Script id="hallmark-slots" strategy="afterInteractive">{`
          window.hallmarkSlots = (materials) => {
            for (const [key, value] of Object.entries(materials)) {
              const slot = document.querySelector('[data-slot="' + key + '"]');
              if (!slot) continue;
              const image = new Image();
              image.src = typeof value === 'string' ? value : value.src;
              image.alt = (typeof value === 'object' && value.alt) || slot.dataset.alt || '';
              slot.querySelectorAll(':scope > img').forEach((oldImage) => oldImage.remove());
              slot.prepend(image);
            }
          };
          document.querySelectorAll('[data-slot] img').forEach((image) => {
            if (image.complete && !image.naturalWidth) image.remove();
            else image.addEventListener('error', () => image.remove(), { once: true });
          });
        `}</Script>
      </body>
    </html>
  );
}

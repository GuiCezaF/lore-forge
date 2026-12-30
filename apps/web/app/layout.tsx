import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { getSiteUrl } from "@/lib/public-env";
import "./globals.css";
import "./evidence-board.css";
import "./dossier-book.css";
import "./dice-roll.css";
import "./clue-board-modal.css";

export const viewport: Viewport = {
  colorScheme: "dark",
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: t("title"),
      template: "%s | LoreForge",
    },
    description: t("description"),
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "LoreForge",
      title: t("title"),
      description: t("description"),
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
    },
    icons: {
      icon: [
        { url: "/favicon.gif", type: "image/gif" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      shortcut: "/favicon.gif",
      apple: "/apple-touch-icon.png",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

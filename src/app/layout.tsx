import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  await connection(); // The address is known when the app runs, not when it is built.
  return { metadataBase: new URL(env.appUrl), title: { default: product.name, template: `%s | ${product.name}` }, openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "TailClaim. The line ended. Your commission didn't." }] }, twitter: { card: "summary_large_image" } };
}
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

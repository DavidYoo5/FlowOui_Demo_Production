import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";

// Figma design font (variable font, so all weights 200–700 are included)
const inter = Inter({
    variable: "--font-inter",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata = {
    title: "FlowOui",
    description: "Your visa application, step by step.",
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={`${inter.variable} ${geistMono.variable}`}>
            <body>{children}</body>
        </html>
    );
}

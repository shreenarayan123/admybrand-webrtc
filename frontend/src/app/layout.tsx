import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";


export const metadata: Metadata = {
  title: "WebRTC VLM Demo",
  description: "Real-time WebRTC Video Language Model Demo",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
<html lang="en">
<body style={{ fontFamily: 'sans-serif', padding: 16 }}>
<h2>Real-time WebRTC VLM Demo</h2>
<nav style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
<Link href="/">Home</Link>
<Link href="/publisher">Publisher (Phone)</Link>
<Link href="/viewer">Viewer (Laptop)</Link>
<Link href="/test">🧪 Camera Test</Link>
</nav>
{children}
</body>
</html>
);
}

"use client";
import { useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";

export default function QRCodeSection({ room }: { room: string }) {
  const [publisherUrl, setPublisherUrl] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPublisherUrl(`${window.location.origin}/publisher?room=${room}`);
    }
  }, [room]);

  if (!publisherUrl) return null; // render nothing until client has the URL

  return (
    <div>
      <QRCodeCanvas value={publisherUrl} />
      <p style={{ marginTop: 8, fontSize: 12 }}>{publisherUrl}</p>
    </div>
  );
}

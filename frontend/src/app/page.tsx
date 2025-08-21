'use client';
import { QRCodeCanvas } from 'qrcode.react';
import {  useMemo, useState } from 'react';


export default function Home() {
const [room, setRoom] = useState('demo');
const base = typeof window !== 'undefined' ? window.location.origin : '';
const url = useMemo(() => `${base}/publisher?room=${encodeURIComponent(room)}`, [base, room]);


return (
<div>
<p>Scan with your phone to open the <b>Publisher</b> page and stream camera.</p>
<input value={room} onChange={e=>setRoom(e.target.value)} placeholder="room" />
<div style={{ marginTop: 12 }}>
<QRCodeCanvas value={url} size={180} />
<div style={{ fontSize: 12, marginTop: 8 }}>{url}</div>
</div>
<p>Then open <a href="/viewer">/viewer</a> on your laptop to see overlays.</p>
</div>
);
}
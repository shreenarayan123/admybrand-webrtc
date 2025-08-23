'use client';
import {  useState } from 'react';
import QRCodeSection from './components/QRCodeSection';


export default function Home() {
const [room, setRoom] = useState('demo');
const base = typeof window !== 'undefined' ? window.location.origin : '';


return (
<div>
<p>Scan with your phone to open the <b>Publisher</b> page and stream camera.</p>
<input value={room} onChange={e=>setRoom(e.target.value)} placeholder="room" />
<div style={{ marginTop: 12 }}>
    <QRCodeSection room={room} />
</div>
<p>Then open <a href="/viewer">/viewer</a> on your laptop to see overlays.</p>
</div>
);
}
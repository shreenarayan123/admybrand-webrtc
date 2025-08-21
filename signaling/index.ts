import { WebSocketServer } from 'ws';


const PORT = Number(process.env.PORT || 4000);
const wss = new WebSocketServer({ port: PORT });


// simple room-based signaling
const rooms = new Map<string, Set<any>>();


wss.on('connection', (ws) => {
let room = '';
ws.on('message', (buf) => {
try {
const msg = JSON.parse(buf.toString());
if (msg.type === 'join' && msg.room) {
room = msg.room;
if (!rooms.has(room)) rooms.set(room, new Set());
rooms.get(room)!.add(ws);
ws.send(JSON.stringify({ type: 'joined', room }));
return;
}
if (room && rooms.has(room)) {
for (const peer of rooms.get(room)!) {
if (peer !== ws && peer.readyState === 1) peer.send(JSON.stringify(msg));
}
}
} catch (_) {}
});
ws.on('close', () => {
if (room && rooms.has(room)) rooms.get(room)!.delete(ws);
});
});


console.log(`Signaling WS on :${PORT}`);
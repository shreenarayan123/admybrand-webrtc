import { WebSocketServer } from 'ws';
import { WebSocket } from 'ws';

const PORT = Number(process.env.PORT || 8080);
const wss = new WebSocketServer({ port: PORT });

// Enhanced room-based signaling for WebRTC
interface Peer {
  ws: WebSocket;
  id: string;
  room: string;
  type?: 'publisher' | 'viewer';
}

const rooms = new Map<string, Map<string, Peer>>();

function generateId(): string {
  return Math.random().toString(36).substr(2, 9);
}

function broadcastToRoom(room: string, message: any, excludeId?: string) {
  const roomPeers = rooms.get(room);
  if (!roomPeers) return;
  
  for (const [peerId, peer] of roomPeers) {
    if (peerId !== excludeId && peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(JSON.stringify(message));
    }
  }
}

function sendToPeer(room: string, targetId: string, message: any) {
  const roomPeers = rooms.get(room);
  if (!roomPeers) return;
  
  const targetPeer = roomPeers.get(targetId);
  if (targetPeer && targetPeer.ws.readyState === WebSocket.OPEN) {
    targetPeer.ws.send(JSON.stringify(message));
  }
}

wss.on('connection', (ws) => {
  const peerId = generateId();
  let currentPeer: Peer | null = null;
  
  console.log(`New connection: ${peerId}`);
  
  ws.on('message', (buf) => {
    try {
      const msg = JSON.parse(buf.toString());
      console.log(`Message from ${peerId}:`, msg.type);
      
      switch (msg.type) {
        case 'join':
          if (msg.room) {
            const room = msg.room;
            
            // Initialize room if it doesn't exist
            if (!rooms.has(room)) {
              rooms.set(room, new Map());
            }
            
            // Create peer object
            currentPeer = {
              ws,
              id: peerId,
              room,
              type: msg.peerType || 'viewer' // publisher or viewer
            };
            
            // Add to room
            rooms.get(room)!.set(peerId, currentPeer);
            
            // Send joined confirmation
            ws.send(JSON.stringify({ 
              type: 'joined', 
              room,
              peerId,
              peerType: currentPeer.type
            }));
            
            // Notify other peers about new peer
            broadcastToRoom(room, {
              type: 'peer-joined',
              peerId,
              peerType: currentPeer.type
            }, peerId);
            
            // Send list of existing peers
            const roomPeers = rooms.get(room)!;
            const existingPeers = Array.from(roomPeers.entries())
              .filter(([id]) => id !== peerId)
              .map(([id, peer]) => ({ peerId: id, peerType: peer.type }));
            
            if (existingPeers.length > 0) {
              ws.send(JSON.stringify({
                type: 'existing-peers',
                peers: existingPeers
              }));
            }
            
            console.log(`Peer ${peerId} joined room ${room} as ${currentPeer.type}`);
          }
          break;
          
      case 'offer':
  if (currentPeer && msg.targetId) {
    sendToPeer(currentPeer.room, msg.targetId, {
      type: 'offer',
      sdp: msg.sdp,
      fromPeerId: peerId
    });
    console.log(`Offer from ${peerId} to ${msg.targetId}`);
  } else {
    // Broadcast offer to viewers only
    if (currentPeer) {
      const roomPeers = rooms.get(currentPeer.room)!;
      for (const [id, peer] of roomPeers) {
        if (id !== peerId && peer.type === 'viewer' && peer.ws.readyState === WebSocket.OPEN) {
          peer.ws.send(JSON.stringify({
            type: 'offer',
            sdp: msg.sdp,
            fromPeerId: peerId
          }));
        }
      }
      console.log(`Offer broadcast from ${peerId} to viewers`);
    }
  }
  break;
          
        case 'answer':
          if (currentPeer && msg.targetId) {
            sendToPeer(currentPeer.room, msg.targetId, {
              type: 'answer',
              sdp: msg.sdp,
              fromPeerId: peerId
            });
            console.log(`Answer from ${peerId} to ${msg.targetId}`);
          } else if (currentPeer && msg.fromPeerId) {
            sendToPeer(currentPeer.room, msg.fromPeerId, {
              type: 'answer',
              sdp: msg.sdp,
              fromPeerId: peerId
            });
            console.log(`Answer from ${peerId} to ${msg.fromPeerId}`);
          }
          break;
          
        case 'ice-candidate':
          if (currentPeer && msg.targetId) {
            sendToPeer(currentPeer.room, msg.targetId, {
              type: 'ice-candidate',
              candidate: msg.candidate,
              fromPeerId: peerId
            });
          } else if (currentPeer && msg.fromPeerId) {
            sendToPeer(currentPeer.room, msg.fromPeerId, {
              type: 'ice-candidate',
              candidate: msg.candidate,
              fromPeerId: peerId
            });
          } else if (currentPeer) {
            // Broadcast to all peers in room
            broadcastToRoom(currentPeer.room, {
              type: 'ice-candidate',
              candidate: msg.candidate,
              fromPeerId: peerId
            }, peerId);
          }
          break;
          
        default:
          console.log(`Unknown message type: ${msg.type}`);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });
  
  ws.on('close', () => {
    if (currentPeer) {
      const room = currentPeer.room;
      const roomPeers = rooms.get(room);
      
      if (roomPeers) {
        roomPeers.delete(peerId);
        
        // Notify other peers about departure
        broadcastToRoom(room, {
          type: 'peer-left',
          peerId
        });
        
        // Clean up empty rooms
        if (roomPeers.size === 0) {
          rooms.delete(room);
          console.log(`Room ${room} deleted (empty)`);
        }
      }
      
      console.log(`Peer ${peerId} disconnected from room ${room}`);
    }
  });
  
  ws.on('error', (error) => {
    console.error(`WebSocket error for peer ${peerId}:`, error);
  });
});

console.log(`WebRTC Signaling Server running on port ${PORT}`);
console.log('Ready to handle WebRTC peer connections!');
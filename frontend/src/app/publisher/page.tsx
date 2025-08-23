"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function PublisherPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<string>("disconnected");
  const searchParams = useSearchParams();
  const room = searchParams.get('room') || 'demo'; // Get room from URL params

  useEffect(() => {
    let pc: RTCPeerConnection | null = null;
    let ws: WebSocket | null = null;
    const sendQueue: string[] = [];

    function wsSend(msg: any) {
      const data = JSON.stringify(msg);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      } else {
        console.log("[Publisher] Queuing message:", msg);
        sendQueue.push(data);
      }
    }

    async function startPublishing() {
      console.log("[Publisher] Initializing for room:", room);
      setConnectionStatus("connecting");

      try {
        // 1. Get camera + mic
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (videoRef.current) videoRef.current.srcObject = stream;
        console.log("[Publisher] Got local stream:", stream);

        // 2. Setup WebRTC PeerConnection
        pc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });

        // Add tracks to connection
        stream.getTracks().forEach((track) => {
          console.log("[Publisher] Adding track:", track.kind, track.enabled);
          pc!.addTrack(track, stream);
        });

        // 3. Connect to signaling server
        const SIGNAL_URL = "wss://38e11082a348.ngrok-free.app";
        ws = new WebSocket(SIGNAL_URL);

        ws.onopen = () => {
          console.log("[Publisher] Connected to signaling server");
          setConnectionStatus("connected");
          // Flush any queued messages
          while (sendQueue.length > 0) {
            const msg = sendQueue.shift()!;
            ws?.send(msg);
          }
          wsSend({ type: "join", room, peerType: "publisher" }); // Fixed: use peerType
        };

        ws.onmessage = async (event) => {
          const msg = JSON.parse(event.data);
          console.log("[Publisher] Received message:", msg);

          if (msg.type === "answer") {
            await pc!.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            console.log("[Publisher] Remote description set (answer).");
          } else if (msg.type === "ice-candidate") {
            try {
              await pc!.addIceCandidate(new RTCIceCandidate(msg.candidate));
              console.log("[Publisher] Added remote ICE candidate.");
            } catch (err) {
              console.error("[Publisher] Error adding ICE:", err);
            }
          } else if (msg.type === "peer-joined" && msg.peerType === "viewer") {
            console.log("[Publisher] Viewer joined, sending offer");
            // Send offer when viewer joins
            const offer = await pc!.createOffer();
            await pc!.setLocalDescription(offer);
            wsSend({ 
              type: "offer", 
              sdp: offer, 
              room,
              targetId: msg.peerId 
            });
          }
        };

        // 4. Handle local ICE candidates
        pc.onicecandidate = (event) => {
          if (event.candidate) {
            console.log("[Publisher] Sending ICE candidate:", event.candidate);
            wsSend({
              type: "ice-candidate",
              candidate: event.candidate,
              room,
            });
          }
        };

        // Handle connection state changes
        pc.onconnectionstatechange = () => {
          console.log("[Publisher] Connection state:", pc!.connectionState);
        };

      } catch (err: any) {
        console.error("[Publisher] Error:", err);
        setError(err.message || "Failed to publish stream");
        setConnectionStatus("error");
      }
    }

    startPublishing();

    return () => {
      pc?.close();
      ws?.close();
    };
  }, [room]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white p-4">
      <h1 className="text-xl mb-4">📡 Publisher - Room: {room}</h1>
      <div className="mb-4">
        Status: <span className={connectionStatus === "connected" ? "text-green-400" : "text-yellow-400"}>
          {connectionStatus}
        </span>
      </div>
      {error && <p className="text-red-500 mb-4">Camera error: {error}</p>}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full max-w-md border border-gray-600 rounded-lg"
      />
      <p className="mt-2 text-sm text-gray-400 text-center">
        Camera is streaming to room "{room}". Check console for debug logs.
      </p>
    </div>
  );
}
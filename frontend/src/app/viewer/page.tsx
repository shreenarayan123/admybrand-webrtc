"use client";

import { useEffect, useState, useRef } from "react";

export default function ViewerPage() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [room, setRoom] = useState("demo");

  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const websocketRef = useRef<WebSocket | null>(null);

  // Add this useEffect after the connectToRoom function
useEffect(() => {
  if (stream && videoRef.current) {
    console.log("[Viewer] Setting video srcObject from useEffect");
    videoRef.current.srcObject = stream;
    videoRef.current.play().catch(err => console.log("Autoplay blocked:", err));
  }
}, [stream]);
  const connectToRoom = async () => {
    try {
      setIsConnecting(true);
      setConnectionStatus("connecting");
      setError("");

      // Create peer connection
      const peerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ],
      });

      peerConnectionRef.current = peerConnection;

      // Add transceivers to receive audio and video
      peerConnection.addTransceiver('audio', { direction: 'recvonly' });
      peerConnection.addTransceiver('video', { direction: 'recvonly' });

      // Handle incoming stream
      peerConnection.ontrack = (event) => {
        console.log("[Viewer] Received remote stream");
        const [remoteStream] = event.streams;
        
        console.log("[Viewer] Stream tracks:", remoteStream.getTracks().map(t => ({
          kind: t.kind,
          enabled: t.enabled,
          readyState: t.readyState,
          muted: t.muted
        })));
        
        // Set stream only once to prevent re-renders
        if (!stream) {
          console.log("[Viewer] Setting stream");
          setStream(remoteStream);
        }
      };

      // Connect to signaling server
      const signaling_url = "wss://38e11082a348.ngrok-free.app";
      const ws = new WebSocket(signaling_url);
      websocketRef.current = ws;

      ws.onopen = () => {
        console.log("[Viewer] Connected to signaling server");
        ws.send(
          JSON.stringify({
            type: "join",
            room,
            peerType: "viewer", // Fixed: consistent naming
          })
        );
      };

      ws.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        console.log("[Viewer] Received message:", message.type);

        if (message.type === "joined") {
          setConnectionStatus("connected");
          console.log(`[Viewer] Joined room: ${message.room} as viewer`);
        } else if (message.type === "peer-joined") {
          console.log(
            `[Viewer] New peer joined: ${message.peerId} (${message.peerType})`
          );
        } else if (message.type === "existing-peers") {
          console.log("[Viewer] Existing peers:", message.peers);
        } else if (message.type === "offer") {
          console.log("[Viewer] Received offer from publisher");
          await peerConnection.setRemoteDescription(
            new RTCSessionDescription(message.sdp)
          );

          const answer = await peerConnection.createAnswer();
          await peerConnection.setLocalDescription(answer);

          ws.send(
            JSON.stringify({
              type: "answer",
              sdp: answer,
              targetId: message.fromPeerId, // Fixed: use fromPeerId from offer
              room, // Include room
            })
          );
          console.log("[Viewer] Answer sent");
        } else if (message.type === "ice-candidate") {
          try {
            await peerConnection.addIceCandidate(
              new RTCIceCandidate(message.candidate)
            );
            console.log("[Viewer] ICE candidate added");
          } catch (err) {
            console.error("[Viewer] Error adding ICE candidate:", err);
          }
        }
      };

      ws.onerror = (error) => {
        console.error("[Viewer] WebSocket error:", error);
        setError("Connection to signaling server failed");
        setConnectionStatus("disconnected");
      };

      ws.onclose = () => {
        console.log("[Viewer] Disconnected from signaling server");
        setConnectionStatus("disconnected");
      };

      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          console.log("[Viewer] Sending ICE candidate");
          ws.send(
            JSON.stringify({
              type: "ice-candidate",
              candidate: event.candidate,
              room, // Include room
            })
          );
        }
      };

      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log("[Viewer] Connection state:", peerConnection.connectionState);
        if (peerConnection.connectionState === "connected") {
          console.log("[Viewer] WebRTC connection established!");
        } else if (
          peerConnection.connectionState === "disconnected" ||
          peerConnection.connectionState === "failed"
        ) {
          setConnectionStatus("disconnected");
          setStream(null);
        }
      };
    } catch (err: any) {
      console.error("[Viewer] Connection error:", err);
      setError(`Connection error: ${err.message}`);
      setConnectionStatus("disconnected");
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    // Close peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Close WebSocket
    if (websocketRef.current) {
      websocketRef.current.close();
      websocketRef.current = null;
    }

    setStream(null);
    setConnectionStatus("disconnected");
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  return (
    <div style={{ padding: "20px", maxWidth: "800px", margin: "0 auto" }}>
      <h1>💻 Viewer - WebRTC Stream</h1>

      {error && (
        <div
          style={{
            background: "#ffebee",
            color: "#c62828",
            padding: "12px",
            borderRadius: "4px",
            marginBottom: "16px",
            border: "1px solid #ffcdd2",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ marginBottom: "20px" }}>
        <label>
          <strong>Room ID: </strong>
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            disabled={connectionStatus !== "disconnected"}
            style={{
              padding: "8px",
              margin: "0 8px",
              border: "1px solid #ccc",
              borderRadius: "4px",
            }}
          />
        </label>
      </div>

      <div style={{ marginBottom: "20px" }}>
        <h3>🌐 Connection Status</h3>
        <p>
          Status:{" "}
          <span
            style={{
              color:
                connectionStatus === "connected"
                  ? "#4CAF50"
                  : connectionStatus === "connecting"
                  ? "#ff9800"
                  : "#f44336",
            }}
          >
            {connectionStatus === "connected"
              ? "✅ Connected"
              : connectionStatus === "connecting"
              ? "🔄 Connecting..."
              : "❌ Disconnected"}
          </span>
        </p>

        {connectionStatus === "disconnected" && (
          <button
            onClick={connectToRoom}
            disabled={isConnecting}
            style={{
              background: "#2196F3",
              color: "white",
              border: "none",
              padding: "12px 24px",
              borderRadius: "4px",
              cursor: isConnecting ? "not-allowed" : "pointer",
              fontSize: "16px",
              opacity: isConnecting ? 0.6 : 1,
            }}
          >
            {isConnecting ? "🔄 Connecting..." : "🔗 Connect to Room"}
          </button>
        )}

        {connectionStatus === "connected" && (
          <button
            onClick={disconnect}
            style={{
              background: "#f44336",
              color: "white",
              border: "none",
              padding: "12px 24px",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "16px",
            }}
          >
            🛑 Disconnect
          </button>
        )}
      </div>

      <div style={{ marginBottom: "20px" }}>
        <h3>📺 Remote Video Stream</h3>
        {stream ? (
          <div>
            <video
              ref={videoRef}
              width="640"
              height="480"
            />
          </div>
        ) : (
          <div
            style={{
              width: "100%",
              maxWidth: "640px",
              height: "360px",
              background: "#f0f0f0",
              border: "2px dashed #ccc",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#666",
            }}
          >
            {connectionStatus === "connected"
              ? "📹 Waiting for video stream..."
              : "📱 Connect to see publisher stream"}
          </div>
        )}
      </div>

      <div
        style={{
          background: "#f5f5f5",
          padding: "16px",
          borderRadius: "4px",
          marginTop: "20px",
        }}
      >
        <h4>📋 Instructions:</h4>
        <ol>
          <li>Enter the same room ID as the publisher (phone)</li>
          <li>Click "Connect to Room" to join</li>
          <li>You should see the live video feed from the publisher</li>
        </ol>
        <p>
          <strong>Note:</strong> Make sure both devices use the same room ID.
        </p>
      </div>
    </div>
  );
}
'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function PublisherContent() {
  const searchParams = useSearchParams();
  const room = searchParams.get('room') || 'demo';
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [cameraPermission, setCameraPermission] = useState<'prompt' | 'granted' | 'denied' | 'checking'>('prompt');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const websocketRef = useRef<WebSocket | null>(null);

  // Check initial camera permission status
  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    if (!navigator.mediaDevices || !navigator.permissions) {
      setCameraPermission('prompt');
      return;
    }
    
    try {
      setCameraPermission('checking');
      const permission = await navigator.permissions.query({ name: 'camera' as PermissionName });
      setCameraPermission(permission.state as 'granted' | 'denied' | 'prompt');
    } catch (error) {
      console.log('Permission API not supported, will prompt user');
      setCameraPermission('prompt');
    }
  };

  const requestCameraAccess = async () => {
    try {
      setError('');
      setCameraPermission('checking');
      console.log('Requesting camera access...');
      
      // Try a simpler camera request first
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      console.log('Camera stream obtained:', mediaStream);
      setStream(mediaStream);
      setCameraPermission('granted');
      
      // Display the stream in the video element
      if (videoRef.current) {
        console.log('Setting video source...');
        videoRef.current.srcObject = mediaStream;
        
        // Ensure the video plays
        videoRef.current.onloadedmetadata = () => {
          console.log('Video metadata loaded, playing...');
          videoRef.current?.play().catch(err => {
            console.error('Error playing video:', err);
          });
        };
      }
      
    } catch (err: any) {
      console.error('Error accessing camera:', err);
      setCameraPermission('denied');
      
      if (err.name === 'NotAllowedError') {
        setError('Camera access denied. Please allow camera permissions and refresh the page.');
      } else if (err.name === 'NotFoundError') {
        setError('No camera found on this device.');
      } else if (err.name === 'NotSupportedError') {
        setError('Camera not supported on this device.');
      } else {
        setError(`Camera access error: ${err.message}`);
      }
    }
  };

  const setupWebRTCConnection = async () => {
    if (!stream) {
      setError('No camera stream available. Please enable camera first.');
      return;
    }

    try {
      setIsConnecting(true);
      setConnectionStatus('connecting');
      setError('');

      // Create peer connection
      const peerConnection = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      });

      peerConnectionRef.current = peerConnection;

      // Add stream to peer connection
      stream.getTracks().forEach(track => {
        peerConnection.addTrack(track, stream);
      });

      // Connect to signaling server
      const signaling_url = process.env.NEXT_PUBLIC_SIGNALING_URL || 'ws://localhost:4000';
      const ws = new WebSocket(signaling_url);
      websocketRef.current = ws;

      ws.onopen = () => {
        console.log('Connected to signaling server');
        ws.send(JSON.stringify({ 
          type: 'join', 
          room,
          peerType: 'publisher'
        }));
      };

      ws.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        console.log('Received message:', message.type);
        
        if (message.type === 'joined') {
          setConnectionStatus('connected');
          console.log(`Joined room: ${message.room} as publisher`);
        } else if (message.type === 'peer-joined') {
          console.log(`New peer joined: ${message.peerId} (${message.peerType})`);
          // If a viewer joins, create an offer
          if (message.peerType === 'viewer') {
            const offer = await peerConnection.createOffer();
            await peerConnection.setLocalDescription(offer);
            ws.send(JSON.stringify({ 
              type: 'offer', 
              sdp: offer.sdp,
              targetId: message.peerId
            }));
          }
        } else if (message.type === 'existing-peers') {
          console.log('Existing peers:', message.peers);
          // Create offers for existing viewers
          for (const peer of message.peers) {
            if (peer.peerType === 'viewer') {
              const offer = await peerConnection.createOffer();
              await peerConnection.setLocalDescription(offer);
              ws.send(JSON.stringify({ 
                type: 'offer', 
                sdp: offer.sdp,
                targetId: peer.peerId
              }));
            }
          }
        } else if (message.type === 'answer') {
          await peerConnection.setRemoteDescription(new RTCSessionDescription({
            type: 'answer',
            sdp: message.sdp
          }));
          console.log('Answer received and set');
        } else if (message.type === 'ice-candidate') {
          await peerConnection.addIceCandidate(new RTCIceCandidate(message.candidate));
          console.log('ICE candidate added');
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        setError('Connection to signaling server failed');
        setConnectionStatus('disconnected');
      };

      ws.onclose = () => {
        console.log('Disconnected from signaling server');
        setConnectionStatus('disconnected');
      };

      // Handle ICE candidates
      peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          ws.send(JSON.stringify({
            type: 'ice-candidate',
            candidate: event.candidate
          }));
        }
      };

      // Handle connection state changes
      peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
      };

    } catch (err: any) {
      console.error('WebRTC setup error:', err);
      setError(`Connection error: ${err.message}`);
      setConnectionStatus('disconnected');
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnectStream = () => {
    // Stop all tracks
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }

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

    setConnectionStatus('disconnected');
    setCameraPermission('prompt');
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectStream();
    };
  }, []);

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto' }}>
      <h1>📱 Publisher - Room: {room}</h1>
      
      {error && (
        <div style={{ 
          background: '#ffebee', 
          color: '#c62828', 
          padding: '12px', 
          borderRadius: '4px', 
          marginBottom: '16px',
          border: '1px solid #ffcdd2'
        }}>
          {error}
        </div>
      )}

      <div style={{ marginBottom: '20px' }}>
        <h3>📹 Camera Status</h3>
        
        {cameraPermission === 'prompt' && (
          <div>
            <p>📸 Camera access required to stream video</p>
            <button 
              onClick={requestCameraAccess}
              style={{
                background: '#4CAF50',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              🎥 Enable Camera
            </button>
          </div>
        )}

        {cameraPermission === 'checking' && (
          <p>🔄 Checking camera permissions...</p>
        )}

        {cameraPermission === 'denied' && (
          <div>
            <p>❌ Camera access denied</p>
            <button 
              onClick={requestCameraAccess}
              style={{
                background: '#ff9800',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              🔄 Try Again
            </button>
          </div>
        )}

        {cameraPermission === 'granted' && stream && (
          <div>
            <p>✅ Camera active - Tracks: {stream.getTracks().length}</p>
            <video 
              ref={videoRef}
              autoPlay 
              playsInline 
              muted
              controls
              style={{ 
                width: '100%', 
                maxWidth: '400px', 
                border: '2px solid #4CAF50',
                borderRadius: '8px',
                backgroundColor: '#000'
              }}
            />
            <div style={{ fontSize: '12px', marginTop: '8px', color: '#666' }}>
              Video tracks: {stream.getVideoTracks().length}, Audio tracks: {stream.getAudioTracks().length}
            </div>
          </div>
        )}

        {cameraPermission === 'granted' && !stream && (
          <div>
            <p>⚠️ Camera granted but no stream available</p>
            <button 
              onClick={requestCameraAccess}
              style={{
                background: '#ff9800',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              🔄 Retry Camera
            </button>
          </div>
        )}
      </div>

      {stream && (
        <div style={{ marginBottom: '20px' }}>
          <h3>🌐 Connection Status</h3>
          <p>Status: <span style={{ 
            color: connectionStatus === 'connected' ? '#4CAF50' : 
                   connectionStatus === 'connecting' ? '#ff9800' : '#f44336'
          }}>
            {connectionStatus === 'connected' ? '✅ Connected' : 
             connectionStatus === 'connecting' ? '🔄 Connecting...' : '❌ Disconnected'}
          </span></p>
          
          {connectionStatus === 'disconnected' && (
            <button 
              onClick={setupWebRTCConnection}
              disabled={isConnecting}
              style={{
                background: '#2196F3',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '4px',
                cursor: isConnecting ? 'not-allowed' : 'pointer',
                fontSize: '16px',
                opacity: isConnecting ? 0.6 : 1
              }}
            >
              {isConnecting ? '🔄 Connecting...' : '🚀 Start Streaming'}
            </button>
          )}

          {connectionStatus === 'connected' && (
            <button 
              onClick={disconnectStream}
              style={{
                background: '#f44336',
                color: 'white',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              🛑 Stop Streaming
            </button>
          )}
        </div>
      )}

      <div style={{ 
        background: '#f5f5f5', 
        padding: '16px', 
        borderRadius: '4px',
        marginTop: '20px'
      }}>
        <h4>📋 Instructions:</h4>
        <ol>
          <li>Allow camera access when prompted</li>
          <li>Click "Start Streaming" to begin</li>
          <li>Open the viewer page on your laptop to see the stream</li>
        </ol>
      </div>
    </div>
  );
}

export default function PublisherPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PublisherContent />
    </Suspense>
  );
}

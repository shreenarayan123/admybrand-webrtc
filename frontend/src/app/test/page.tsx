'use client';

import { useEffect, useState, useRef } from 'react';

export default function CameraTestPage() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    checkDevices();
  }, []);

  const checkDevices = async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      setDevices(deviceList);
      console.log('Available devices:', deviceList);
    } catch (err) {
      console.error('Error enumerating devices:', err);
    }
  };

  const startCamera = async () => {
    try {
      setError('');
      console.log('Starting camera...');
      
      const constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false // Start without audio to simplify
      };
      
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('Got media stream:', mediaStream);
      console.log('Video tracks:', mediaStream.getVideoTracks());
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        console.log('Set video srcObject');
        
        videoRef.current.onloadedmetadata = () => {
          console.log('Video metadata loaded');
          if (videoRef.current) {
            videoRef.current.play()
              .then(() => console.log('Video playing'))
              .catch(err => console.error('Play error:', err));
          }
        };
      }
      
    } catch (err: any) {
      console.error('Camera error:', err);
      setError(`Camera error: ${err.name} - ${err.message}`);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => {
        console.log('Stopping track:', track.kind);
        track.stop();
      });
      setStream(null);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>🧪 Camera Test Page</h1>
      
      {error && (
        <div style={{ 
          background: '#ffebee', 
          color: '#c62828', 
          padding: '12px', 
          borderRadius: '4px', 
          marginBottom: '16px'
        }}>
          {error}
        </div>
      )}

      <div style={{ marginBottom: '20px' }}>
        <h3>📹 Available Devices:</h3>
        <ul>
          {devices.map((device, i) => (
            <li key={i}>
              {device.kind}: {device.label || `Device ${i}`}
            </li>
          ))}
        </ul>
      </div>

      <div style={{ marginBottom: '20px' }}>
        {!stream ? (
          <button 
            onClick={startCamera}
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
            📷 Start Camera
          </button>
        ) : (
          <button 
            onClick={stopCamera}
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
            🛑 Stop Camera
          </button>
        )}
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>📺 Video Preview:</h3>
        <video 
          ref={videoRef}
          autoPlay 
          playsInline 
          muted
          controls
          style={{ 
            width: '100%', 
            maxWidth: '640px', 
            height: 'auto',
            border: '2px solid #ddd',
            borderRadius: '8px',
            backgroundColor: '#000'
          }}
        />
      </div>

      {stream && (
        <div style={{ marginBottom: '20px' }}>
          <h3>📊 Stream Info:</h3>
          <ul>
            <li>Video tracks: {stream.getVideoTracks().length}</li>
            <li>Audio tracks: {stream.getAudioTracks().length}</li>
            <li>Stream ID: {stream.id}</li>
            {stream.getVideoTracks().map((track, i) => (
              <li key={i}>
                Video track {i}: {track.label} - {track.readyState}
                <br />Settings: {JSON.stringify(track.getSettings())}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

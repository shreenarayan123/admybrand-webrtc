# Real-time WebRTC VLM (Video Language Model)

A real-time computer vision application that uses WebRTC for live video streaming and processes frames through a Vision Language Model (VLM) for object detection and analysis.

## 🏗️ Architecture

This project consists of three main services:

- **Frontend** (Next.js/React): Web interface for video streaming and displaying results
- **Signaling Server** (Node.js/TypeScript): WebRTC signaling server for peer connections
- **Inference Server** (Python/FastAPI): ML inference service for video analysis

## 🚀 Quick Start

One-command demo: phone → WebRTC → browser → (WASM or Server) → detections → overlay + metrics.

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.12+ (for local development)

### Run with Docker

```bash
# WASM mode (default, low-resource)
./start.sh
# or
MODE=wasm ./start.sh

# SERVER mode (starts FastAPI inference container too)
MODE=server ./start.sh
# or
./start.sh server
```

### Local Development

1. **Install dependencies:**

```bash
# Frontend
cd frontend && npm install

# Signaling server
cd signaling && npm install

# Python server
cd server && pip install -e .
```

2. **Start services individually:**

```bash
# Terminal 1: Signaling server
cd signaling && npm run dev

# Terminal 2: Frontend
cd frontend && npm run dev

# Terminal 3: Inference server (if using server mode)
cd server && uvicorn main:app --reload --port 8000
```

## 📁 Project Structure

```
webrtc-vlm/
├── frontend/          # Next.js React frontend
├── signaling/         # WebRTC signaling server
├── server/           # Python FastAPI inference server
├── bench/            # Benchmarking tools
├── docker-compose.yml
├── start.sh
└── README.md
```

## 🛠️ Technologies Used

- **Frontend**: Next.js, React, TypeScript, Tailwind CSS
- **Signaling**: Node.js, TypeScript, WebSocket (ws)
- **Backend**: Python, FastAPI, NumPy, Pillow
- **Infrastructure**: Docker, Docker Compose

## 📝 Environment Variables

Create `.env` files in each service directory as needed:

### Frontend (.env.local)
```
NODE_ENV=development
MODE=wasm
SIGNALING_URL=ws://localhost:4000
SERVER_URL=http://localhost:8000
```

### Signaling (.env)
```
PORT=4000
```

### Server (.env)
```
PORT=8000
```

## 🔧 Development

### Adding New Features

1. **Frontend changes**: Edit files in `frontend/src/`
2. **Signaling changes**: Edit `signaling/index.ts`
3. **Server changes**: Edit `server/main.py`

### Running Tests

```bash
# Frontend tests
cd frontend && npm test

# Server tests
cd server && python -m pytest
```

## 📊 Performance Modes

- **WASM Mode**: Client-side inference using WebAssembly (lower latency, privacy-focused)
- **Server Mode**: Server-side inference using FastAPI (more powerful models, higher accuracy)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- WebRTC community for real-time communication protocols
- FastAPI for the high-performance Python web framework
- Next.js team for the React framework

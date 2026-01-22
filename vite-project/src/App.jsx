import { useState, useEffect, useRef } from 'react'
import { socket } from './ws.js'
import './App.css'


function App() {
  const peerRef = useRef(null);
  const streamRef = useRef(null);
   const [roomId, setRoomId] = useState("");
  const [joined, setJoined] = useState(false);

  const createPeerConnection = () => {
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    peer.ontrack = (e) => {
      const audio = document.createElement("audio");
      audio.srcObject = e.streams[0];
      audio.autoplay = true;
      document.body.appendChild(audio);
    }

    peer.oneicecandidate = (e) => {
      if (e.candidate) {
        socket.emit("candidate", {
          roomId,
          candidate: e.candidate
        });
      }
    }

    return peer;
  }

  const joinRoom = async () => {
    //emit event join room
    socket.emit("join-room",roomId);
    setJoined(true);

    streamRef.current = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });

    peerRef.current = createPeerConnection();

    streamRef.current.getTracks().forEach((track) => {
      peerRef.current.addTrack(track, streamRef.current);
    });
  }

  const startCall = async () => {
    const offer = await peerRef.current.createOffer();
    await peerRef.current.setLocalDescription(offer);

    socket.emit("offer", { roomId, offer });
  }

  socket.on("offer", async (offer) => {
    if (!peerRef.current) {
      peerRef.current = createPeer();
    }

    await peerRef.current.setRemoteDescription(offer);
    const answer = await peerRef.current.createAnswer();
    await peerRef.current.setLocalDescription(answer);

    socket.emit("answer", { roomId, answer });
  });

  socket.on("answer", async (answer) => {
    await peerRef.current.setRemoteDescription(answer);
  });

  socket.on("ice-candidate", (candidate) => {
    peerRef.current.addIceCandidate(candidate);
  });

  return (
    <div style={{ padding: 20 }}>
      <h2>🎧 Audio Chat Practice</h2>

      {!joined && (
        <>
          <input
            placeholder="Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
          />
          <button onClick={joinRoom}>Join Room</button>
        </>
      )}

      {joined && (
        <>
          <p>Room: {roomId}</p>
          <button onClick={startCall}>Start Call</button>
        </>
      )}
    </div>
  )
}

export default App

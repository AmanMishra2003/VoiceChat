import { useEffect, useRef, useState } from "react";
import { socket } from "./ws";

export default function App() {
  const peerRef = useRef(null);
  const streamRef = useRef(null);

  const [roomId, setRoomId] = useState("");
  const [joined, setJoined] = useState(false);

  const createPeerConnection = () => {
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });

    peer.ontrack = (e) => {
      const audio = document.createElement("audio");
      audio.srcObject = e.streams[0];
      audio.autoplay = true;
      document.body.appendChild(audio);
    };

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit("ice-candidate", {
          roomId,
          candidate: e.candidate
        });
      }
    };

    return peer;
  };

  const joinRoom = async () => {
    socket.emit("join-room", roomId);
    setJoined(true);

    streamRef.current = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    peerRef.current = createPeerConnection();

    streamRef.current.getTracks().forEach((track) => {
      peerRef.current.addTrack(track, streamRef.current);
    });
  };

  const startCall = async () => {
    const offer = await peerRef.current.createOffer();
    await peerRef.current.setLocalDescription(offer);

    socket.emit("offer", { roomId, offer });
  };

  useEffect(() => {
    socket.on("offer", async (offer) => {
      if (!peerRef.current) {
        peerRef.current = createPeerConnection();
      }

      await peerRef.current.setRemoteDescription(offer);

      const answer = await peerRef.current.createAnswer();
      await peerRef.current.setLocalDescription(answer);

      socket.emit("answer", { roomId, answer });
    });

    socket.on("answer", async (answer) => {
      await peerRef.current.setRemoteDescription(answer);
    });

    socket.on("ice-candidate", async ({ candidate }) => {
      if (candidate) {
        await peerRef.current.addIceCandidate(candidate);
      }
    });

    return () => {
      socket.off("offer");
      socket.off("answer");
      socket.off("ice-candidate");
    };
  }, [roomId]);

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
  );
}

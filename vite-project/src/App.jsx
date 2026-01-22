import { useEffect, useRef, useState } from "react";
import { socket } from "./ws";

export default function App() {
  const peerRef = useRef(null);
  const streamRef = useRef(null);
  const iceCandidatesQueue = useRef([]);

  const [roomId, setRoomId] = useState("");
  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState("Not connected");

  const createPeerConnection = () => {
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });

    peer.ontrack = (e) => {
      console.log("Received remote track");
      const audio = document.createElement("audio");
      audio.srcObject = e.streams[0];
      audio.autoplay = true;
      document.body.appendChild(audio);
      setStatus("Connected - receiving audio");
    };

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit("ice-candidate", {
          roomId,
          candidate: e.candidate
        });
      }
    };

    peer.onconnectionstatechange = () => {
      setStatus(`Connection: ${peer.connectionState}`);
    };

    return peer;
  };

  const joinRoom = async () => {
    try {
      setStatus("Getting microphone access...");
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      socket.emit("join-room", roomId);
      setJoined(true);

      peerRef.current = createPeerConnection();
      streamRef.current.getTracks().forEach((track) => {
        peerRef.current.addTrack(track, streamRef.current);
      });

      setStatus("Joined room - ready to call");
    } catch (err) {
      setStatus("Error: " + err.message);
    }
  };

  const startCall = async () => {
    const offer = await peerRef.current.createOffer();
    await peerRef.current.setLocalDescription(offer);
    socket.emit("offer", { roomId, offer });
    setStatus("Offer sent");
  };

  useEffect(() => {
    socket.on("offer", async (offer) => {
      if (!peerRef.current) {
        peerRef.current = createPeerConnection();
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => {
            peerRef.current.addTrack(track, streamRef.current);
          });
        }
      }

      await peerRef.current.setRemoteDescription(new RTCSessionDescription(offer));

      while (iceCandidatesQueue.current.length > 0) {
        const candidate = iceCandidatesQueue.current.shift();
        await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      }

      const answer = await peerRef.current.createAnswer();
      await peerRef.current.setLocalDescription(answer);
      socket.emit("answer", { roomId, answer });
    });

    socket.on("answer", async (answer) => {
      await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      
      while (iceCandidatesQueue.current.length > 0) {
        const candidate = iceCandidatesQueue.current.shift();
        await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      }
    });

    socket.on("ice-candidate", async ({ candidate }) => {
      if (candidate && peerRef.current) {
        if (peerRef.current.remoteDescription) {
          await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
          iceCandidatesQueue.current.push(candidate);
        }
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
      <h2>🎧 Audio Chat</h2>
      <div style={{ marginBottom: 10 }}>Status: {status}</div>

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
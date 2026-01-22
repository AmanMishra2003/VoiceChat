const express = require('express');
const app = express();
const {Server} = require('socket.io');
const {createServer} = require('http');
const cors = require('cors');
app.use(express.json());

app.use(cors({
    origin:"*"
}));

const server = createServer(app);
const io = new Server(server,{
    cors:{
        origin:"*"
    }
})


io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join-room", (roomId) => {
    socket.join(roomId);
    console.log(`User joined room ${roomId}`);
  });

  socket.on("offer", ({ roomId, offer }) => {
    socket.to(roomId).emit("offer", offer);
  });

  socket.on("answer", ({ roomId, answer }) => {
    socket.to(roomId).emit("answer", answer);
  });

  socket.on("ice-candidate", ({ roomId, candidate }) => {
    socket.to(roomId).emit("ice-candidate", candidate);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(3000, () => {
    console.log('Server is running on port 3000');
});


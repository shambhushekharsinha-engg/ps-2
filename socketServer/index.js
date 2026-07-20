import express from "express"
import http from "http"
import dotenv from "dotenv"
import { Server } from "socket.io"
import axios from "axios"

dotenv.config()

import mongoose from "mongoose"
import User from "./models/user.models.js"

await mongoose.connect(process.env.MONGODB_URL)
const app=express()
app.use(express.json())
const server=http.createServer(app)
const port=process.env.PORT || 5000

const io=new Server(server,{
    cors:{
        origin:process.env.NEXT_BASE_URL
    }
})



app.post("/emit", async (req, res) => {
  const { userId, event, data } = req.body;

  try {
    const user = await User.findById(userId);

    if (user?.socketId) {
      io.to(user.socketId).emit(event, data);
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
});

io.on("connection", (socket) => {

  socket.on("identity", async (userId) => {
    try {
      if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return;

      const user = await User.findById(userId);
      if (!user) return;

      socket.userId = userId;

      await User.findByIdAndUpdate(userId, {
        socketId: socket.id,
        isOnline: true
      });
    } catch (err) {
      console.error("Socket identity error:", err);
    }
  });

// server.js — sab jagah ek hi format rakho

socket.on("join-booking", (bookingId) => {
  if (!bookingId) return;
  console.log("joining room:", `booking-${bookingId}`);
  socket.join(`booking-${bookingId}`);  // ← prefix add karo
});

socket.on("driver-location-update", (data) => {
  if (!data?.bookingId) return;
  io.to(`booking-${data.bookingId}`)   // ✅ already sahi
    .emit("driver-location", {
      latitude: data.latitude,
      longitude: data.longitude,
      status: "arriving"
    });
});

socket.on("chat-message", (msg) => {
  if (!msg?.rideId) return;
  console.log("chat to room:", `booking-${msg.rideId}`);
  io.to(`booking-${msg.rideId}`).emit("chat-message", msg);  // ← prefix add karo
});

  socket.on("update-location", async ({ latitude, longitude }) => {
    try {
      if (!socket.userId || latitude === undefined || longitude === undefined) return;

      await User.findByIdAndUpdate(socket.userId, {
        location: {
          type: "Point",
          coordinates: [longitude, latitude]
        }
      });
    } catch (err) {
      console.error("Socket update-location error:", err);
    }
  });
 

  socket.on("disconnect", async () => {
    try {
      if (!socket.userId) return;

      await User.findByIdAndUpdate(socket.userId, {
        isOnline: false,
        socketId: null
      });
    } catch (err) {
      console.error("Socket disconnect error:", err);
    }
  });

});






server.listen(port,()=>{
    console.log("server started at",port)
})
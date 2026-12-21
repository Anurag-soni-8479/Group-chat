const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
const allowedOrigin = "https://anurag-soni-8479.github.io";
const chatPassword = process.env.CHAT_PASSWORD;

if (!chatPassword) {
    throw new Error("CHAT_PASSWORD must be configured before starting the chat server.");
}

app.use(cors({
    origin: allowedOrigin,
    credentials: true
}));

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: [allowedOrigin],
        methods: ["GET", "POST"],
        credentials: true
    }
});

io.use((socket, next) => {
    const suppliedPassword = socket.handshake.auth && socket.handshake.auth.password;
    if (suppliedPassword !== chatPassword) {
        return next(new Error("Invalid passcode"));
    }

    next();
});

const users = new Map();
let messages = [];

io.on("connection", (socket) => {
    console.log("User Connected:", socket.id);

    socket.on("join", (name) => {
        if (typeof name !== "string") return;
        const username = name.trim().slice(0, 30);
        if (!username) return;

        socket.data.username = username;
        users.set(socket.id, username);

        socket.emit("oldMessages", messages);
        io.emit("users", Array.from(users.values()));
    });

    socket.on("chatMessage", (data) => {
        if (!socket.data.username || !data || typeof data.text !== "string") return;
        const text = data.text.trim().slice(0, 2000);
        if (!text) return;

        const message = {
            user: socket.data.username,
            text,
            time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        };
        messages.push(message);
        if (messages.length > 500) messages.shift();

        io.emit("newMessage", message);
    });

    socket.on("disconnect", () => {
        users.delete(socket.id);
        io.emit("users", Array.from(users.values()));

        console.log("User Disconnected:", socket.id);
    });

});

setInterval(() => {

    messages = [];

    io.emit("oldMessages", []);

    io.emit("chatCleared");

    console.log("All messages cleared automatically");

}, 6 * 60 * 60 * 1000); 

server.listen(process.env.PORT || 3000, () => {
    console.log(`Server running on port ${process.env.PORT || 3000}`);
});
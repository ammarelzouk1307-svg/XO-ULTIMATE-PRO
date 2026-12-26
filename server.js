const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_, res) => res.json({ ok: true, app: "XO ULTIMATE PRO" }));
const rooms = new Map();
function code(){return Math.random().toString(36).slice(2,7).toUpperCase();}
function lines(size, need){const out=[];for(let r=0;r<size;r++)for(let c=0;c<size;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){const a=[];for(let k=0;k<need;k++){const rr=r+dr*k,cc=c+dc*k;if(rr<0||rr>=size||cc<0||cc>=size)break;a.push(rr*size+cc)}if(a.length===need)out.push(a)}return out;}
function winner(room){for(const line of lines(room.size,room.winNeed)){const v=room.board[line[0]];if(v&&line.every(i=>room.board[i]===v))return v;}return room.board.every(Boolean)?"D":null;}
function sendState(code, message){const r=rooms.get(code);if(!r)return;io.to(code).emit("state",{board:r.board,turn:r.turn,over:r.over,history:r.history,message,winner:r.winner,size:r.size,winNeed:r.winNeed});}
io.on("connection",socket=>{
 socket.on("createRoom",({size=3,winNeed=3,mode="classic"}={})=>{let c=code();while(rooms.has(c))c=code();const s=Math.max(3,Math.min(6,Number(size)||3));const n=Math.max(3,Math.min(s,Number(winNeed)||3));rooms.set(c,{players:[socket.id],size:s,winNeed:n,mode,board:Array(s*s).fill(""),turn:"X",over:false,winner:null,history:[]});socket.join(c);socket.data.room=c;socket.data.mark="X";socket.emit("roomCreated",{code:c});sendState(c,"في انتظار اللاعب الثاني");});
 socket.on("joinRoom",({code:c}={})=>{c=String(c||"").toUpperCase();const r=rooms.get(c);if(!r||r.players.length>=2)return socket.emit("roomError","الغرفة غير موجودة أو مكتملة.");if(r.players.includes(socket.id))return;const mark=r.players.length===0?"X":"O";r.players.push(socket.id);socket.join(c);socket.data.room=c;socket.data.mark=mark;socket.emit("roomJoined",{code:c,mark});io.to(c).emit("playerJoined");sendState(c,"بدأت المباراة — دور X");});
 socket.on("makeMove",({room:c,index}={})=>{const r=rooms.get(c);if(!r||r.over||r.players.length!==2||socket.data.room!==c||socket.data.mark!==r.turn||!Number.isInteger(index)||index<0||index>=r.board.length||r.board[index])return;r.history.push({board:[...r.board],turn:r.turn});r.board[index]=r.turn;const w=winner(r);if(w){r.over=true;r.winner=w;}else r.turn=r.turn==="X"?"O":"X";sendState(c,w?`انتهت الجولة: ${w}`:`دور ${r.turn}`);});
 socket.on("newRound",({room:c}={})=>{const r=rooms.get(c);if(!r||!r.players.includes(socket.id))return;r.board=Array(r.size*r.size).fill("");r.turn="X";r.over=false;r.winner=null;r.history=[];sendState(c,"جولة جديدة — دور X");});
 socket.on("disconnect",()=>{const c=socket.data.room;const r=rooms.get(c);if(!r)return;io.to(c).emit("opponentLeft");rooms.delete(c);});
});
const PORT=process.env.PORT||3000;server.listen(PORT,"0.0.0.0",()=>console.log(`XO server running on ${PORT}`));

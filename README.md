# #153 Real-Time Chat App — Advanced

First project of the Advanced 48 (#153–200) in the 280-project plan:
152 done -> 48 Advanced = 200 -> 50 Cybersecurity = 250 -> 30 AI = 280.

**Built by MITHAIGHAR TOUFIQ**

## How to run

Double-click `index.html`. It works fully offline in the browser
(`file://`), no internet, no server, no install.

Files: `index.html` (structure) · `style.css` (design) · `script.js` (logic)

## Features

- **Multi-room chat** — three seeded rooms (`#general`, `#tousi-build`,
  `#random`), create your own rooms, switch instantly
- **Simulated real-time peers** — four bot peers (Aisha, Rahul, Sana,
  Vikram) with online/away status, typing indicator, and contextual
  replies (greetings, questions, thanks, goodbye). Ambient peer messages
  arrive in other rooms and raise **unread count** badges
- **Send / edit / delete** your own messages (edited messages are marked)
- **Reactions** — Like / Love / Haha text reactions (no emojis) on any message, toggle on/off, counts shown;
  peers sometimes react too
- **Reply-to** — quote the original message inside your reply
- **Search** — live search inside the current room with match highlighting
  and a result count
- **Online users list** with avatars and presence dots
- **Timestamps** on every message, **username setting** (persisted)
- **localStorage persistence** — rooms, messages, reactions, unread counts
  and your name survive a page reload; data never leaves the browser
- **Input safety** — empty messages/names/room names rejected with a clear
  error, 1000-character limit, all user text HTML-escaped (no XSS via
  message text), duplicate room names handled
- **Keyboard** — Enter sends, Shift+Enter adds a new line
- Responsive layout with a slide-in rooms panel on mobile

## Architecture

Single-page app, vanilla JS, no frameworks:

- `state` object = `{ username, activeRoom, rooms[] }`, each room holds
  `messages[]` (`id, author, authorId, text, ts, edited, replyTo, reactions`)
- Every mutation goes through `saveState()` -> `localStorage`
  (key `tousi153_chat_v1`), loaded back on start with a seeded fallback
- Rendering is three pure functions: `renderRooms()`, `renderUsers()`,
  `renderMessages()`; events are delegated per element at render time
- The "real-time" layer is a local event simulator: `scheduleBotReply()`
  shows a typing indicator, then delivers a peer message after a
  human-like delay; `ambientTick()` posts occasional peer messages to
  inactive rooms so unread badges behave like a real chat client

## Honest limits

- **There is no real server and no WebSocket.** Peers are local bots in
  your browser, clearly labelled as a simulation in the UI. Two real
  people cannot chat through this file — that needs a backend.
- Messages live in one browser's localStorage only; clearing site data
  deletes them. No accounts, no encryption, no file/image sharing.

### Equivalent real WebSocket version (sketch)

The same UI would talk to a small Node server like this:

```js
// server.js — npm i ws
const { WebSocketServer } = require('ws');
const wss = new WebSocketServer({ port: 8080 });
const rooms = new Map(); // roomId -> Set<socket>

wss.on('connection', (socket) => {
  socket.on('message', (raw) => {
    const msg = JSON.parse(raw); // {type:'join'|'message'|'typing', room, ...}
    if (msg.type === 'join') {
      if (!rooms.has(msg.room)) rooms.set(msg.room, new Set());
      rooms.get(msg.room).add(socket);
      socket.room = msg.room;
    }
    if (msg.type === 'message' || msg.type === 'typing') {
      for (const peer of rooms.get(socket.room) || []) {
        if (peer !== socket && peer.readyState === 1) peer.send(JSON.stringify(msg));
      }
    }
  });
  socket.on('close', () => rooms.get(socket.room)?.delete(socket));
});
```

On the client, `scheduleBotReply()` would be replaced by
`socket.send(JSON.stringify({type:'message', room, text}))` and incoming
socket messages would call the same `addMessage()` used here — the render
and persistence layers stay unchanged.

## Verification

Double-checked before delivery: `node --check script.js`, jsdom core-flow
tests (send, bot reply, room create/switch, search, reactions, edit,
delete, reply, persistence roundtrip, invalid input), credit grep in UI
and README, external-reference scan. See build report for results.

Built by MITHAIGHAR TOUFIQ

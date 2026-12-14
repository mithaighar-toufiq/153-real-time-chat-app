'use strict';
/* #153 Real-Time Chat App — Advanced
   Simulated real-time peers (local bots). No server, no network.
   All data stays in this browser (localStorage). */

var STORE_KEY = 'tousi153_chat_v1';
var MAX_LEN = 1000;

var PEERS = [
  { id: 'peer-aisha', name: 'Aisha', color: '#5eead4', status: 'online' },
  { id: 'peer-rahul', name: 'Rahul', color: '#fbbf24', status: 'online' },
  { id: 'peer-sana',  name: 'Sana',  color: '#93c5fd', status: 'away'   },
  { id: 'peer-vikram',name: 'Vikram',color: '#fca5a5', status: 'online' }
];

var BOT_LINES = [
  'That sounds good, tell me more.',
  'Haha, exactly what I was thinking.',
  'Nice one. Did you test it on mobile too?',
  'Agreed. Let us lock this and move to the next step.',
  'Interesting — how long did that take you?',
  'Good point. I will note that down.',
  'Yes! This is the way.',
  'Wait, really? That is actually impressive.',
  'Okay, I am in. When do we start?',
  'Perfect, that clears my doubt.'
];
var BOT_QUESTIONS = [
  'What are you building next?',
  'Did you finish the last task?',
  'Tea or coffee, final answer?',
  'Any update on the project?',
  'Who is free this evening?'
];

function uid() {
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function nowTime(ts) {
  var d = new Date(ts);
  var h = d.getHours(), m = d.getMinutes();
  var ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function initials(name) {
  var parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0] || '?')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}
function colorFor(name) {
  var palette = ['#5eead4', '#fbbf24', '#93c5fd', '#fca5a5', '#a7f3d0', '#fcd34d'];
  var sum = 0;
  for (var i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return palette[sum % palette.length];
}

/* ---------------- state ---------------- */
function seedState() {
  var t = Date.now();
  function msg(author, authorId, text, minsAgo) {
    return { id: uid() + minsAgo, author: author, authorId: authorId, text: text,
             ts: t - minsAgo * 60000, edited: false, replyTo: null, reactions: {} };
  }
  return {
    username: 'Guest',
    activeRoom: 'general',
    rooms: [
      { id: 'general', name: 'general', unread: 0, messages: [
        msg('Aisha', 'peer-aisha', 'Welcome to the chat room. This is a local simulation, so we peers are bots — but everything else works like a real chat app.', 42),
        msg('Rahul', 'peer-rahul', 'Try creating a new room from the left panel, or search messages from the top.', 40),
        msg('Sana', 'peer-sana', 'You can also react, reply, edit and delete your own messages.', 38)
      ]},
      { id: 'tousi-build', name: 'tousi-build', unread: 0, messages: [
        msg('Vikram', 'peer-vikram', '152 projects done. Now the Advanced 48 starts with this chat app, #153.', 95),
        msg('Aisha', 'peer-aisha', 'Sequence-wise, no skipping. That is the rule.', 90)
      ]},
      { id: 'random', name: 'random', unread: 0, messages: [
        msg('Rahul', 'peer-rahul', 'Tea or coffee? This room decides nothing, ever.', 300)
      ]}
    ]
  };
}

var state;
function loadState() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length) return parsed;
    }
  } catch (e) { /* storage unavailable: fall through to seed */ }
  return seedState();
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}
state = loadState();

var replyTarget = null;   // message object being replied to
var editingId = null;     // message id being edited
var searchQuery = '';

/* ---------------- dom ---------------- */
function $(id) { return document.getElementById(id); }
var els = {
  sidebar: $('sidebar'), roomList: $('roomList'), userList: $('userList'),
  onlineCount: $('onlineCount'), roomTitle: $('roomTitle'), roomMeta: $('roomMeta'),
  messageList: $('messageList'), typingBar: $('typingBar'), typingText: $('typingText'),
  replyBar: $('replyBar'), replyText: $('replyText'), composer: $('composer'),
  messageInput: $('messageInput'), composerError: $('composerError'),
  usernameInput: $('usernameInput'), meName: $('meName'),
  newRoomBox: $('newRoomBox'), newRoomInput: $('newRoomInput'),
  searchInput: $('searchInput'), searchMeta: $('searchMeta')
};

function activeRoom() {
  for (var i = 0; i < state.rooms.length; i++) {
    if (state.rooms[i].id === state.activeRoom) return state.rooms[i];
  }
  return state.rooms[0];
}
function findRoom(id) {
  for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) return state.rooms[i];
  return null;
}
function scrollToBottom() {
  try { els.messageList.scrollTop = els.messageList.scrollHeight; } catch (e) { /* jsdom */ }
}
function setError(text) { els.composerError.textContent = text || ''; }

/* ---------------- render ---------------- */
function renderRooms() {
  els.roomList.innerHTML = '';
  state.rooms.forEach(function (room) {
    var li = document.createElement('li');
    li.className = 'room-item' + (room.id === state.activeRoom ? ' active' : '');
    li.setAttribute('data-room', room.id);
    var html = '<span class="hash">#</span><span class="rname">' + esc(room.name) + '</span>';
    if (room.unread > 0 && room.id !== state.activeRoom) {
      html += '<span class="unread">' + room.unread + '</span>';
    }
    li.innerHTML = html;
    li.addEventListener('click', function () { switchRoom(room.id); });
    els.roomList.appendChild(li);
  });
}

function renderUsers() {
  els.userList.innerHTML = '';
  var me = document.createElement('li');
  me.className = 'user-item';
  me.innerHTML = '<span class="avatar" style="background:' + colorFor(state.username) + '">' +
    esc(initials(state.username)) + '</span><span>' + esc(state.username) + ' (you)</span><span class="dot"></span>';
  els.userList.appendChild(me);
  var online = 1;
  PEERS.forEach(function (p) {
    if (p.status === 'online') online++;
    var li = document.createElement('li');
    li.className = 'user-item';
    li.innerHTML = '<span class="avatar" style="background:' + p.color + '">' + esc(initials(p.name)) +
      '</span><span>' + esc(p.name) + '</span><span class="dot' + (p.status === 'away' ? ' away' : '') + '"></span>';
    els.userList.appendChild(li);
  });
  els.onlineCount.textContent = String(online);
}

function highlight(text, q) {
  var safe = esc(text);
  if (!q) return safe;
  var idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return safe;
  return esc(text.slice(0, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>' +
         esc(text.slice(idx + q.length));
}

function renderMessages() {
  var room = activeRoom();
  els.roomTitle.textContent = '# ' + room.name;
  els.roomMeta.textContent = room.messages.length + (room.messages.length === 1 ? ' message' : ' messages') +
    ' · simulated peers';
  els.messageList.innerHTML = '';

  var q = searchQuery.trim();
  var visible = room.messages.filter(function (m) {
    return !q || m.text.toLowerCase().indexOf(q.toLowerCase()) !== -1 ||
           m.author.toLowerCase().indexOf(q.toLowerCase()) !== -1;
  });
  els.searchMeta.textContent = q ? visible.length + ' found' : '';

  if (!visible.length) {
    var empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = q ? 'No messages match "' + q + '" in this room.'
                          : 'No messages yet. Say hello below.';
    els.messageList.appendChild(empty);
    return;
  }

  visible.forEach(function (m) {
    var mine = m.authorId === 'me';
    var wrap = document.createElement('div');
    wrap.className = 'msg' + (mine ? ' mine' : '');
    wrap.setAttribute('data-id', m.id);

    var avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.style.background = mine ? colorFor(state.username) : colorFor(m.author);
    avatar.textContent = initials(m.author);
    wrap.appendChild(avatar);

    var bubble = document.createElement('div');
    bubble.className = 'bubble';

    var head = document.createElement('div');
    head.className = 'msg-head';
    head.innerHTML = '<span class="author">' + esc(mine ? state.username : m.author) + '</span>' +
      '<time>' + nowTime(m.ts) + '</time>' +
      (m.edited ? '<span class="edited">(edited)</span>' : '');
    bubble.appendChild(head);

    if (m.replyTo) {
      var quote = document.createElement('div');
      quote.className = 'quote';
      quote.textContent = m.replyTo.author + ': ' + m.replyTo.text;
      bubble.appendChild(quote);
    }

    if (editingId === m.id) {
      var editBox = document.createElement('div');
      editBox.className = 'edit-box';
      var ta = document.createElement('textarea');
      ta.value = m.text; ta.maxLength = MAX_LEN; ta.rows = 2;
      ta.setAttribute('data-edit-input', m.id);
      var row = document.createElement('div');
      row.className = 'row';
      var saveBtn = document.createElement('button');
      saveBtn.type = 'button'; saveBtn.textContent = 'Save edit';
      saveBtn.addEventListener('click', function () { saveEdit(m.id, ta.value); });
      var cancelBtn = document.createElement('button');
      cancelBtn.type = 'button'; cancelBtn.className = 'ghost-btn'; cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', function () { editingId = null; renderMessages(); });
      row.appendChild(cancelBtn); row.appendChild(saveBtn);
      editBox.appendChild(ta); editBox.appendChild(row);
      bubble.appendChild(editBox);
    } else {
      var body = document.createElement('div');
      body.className = 'msg-text';
      body.innerHTML = highlight(m.text, q);
      bubble.appendChild(body);
    }

    var reactionKeys = Object.keys(m.reactions || {});
    if (reactionKeys.length) {
      var rWrap = document.createElement('div');
      rWrap.className = 'reactions';
      reactionKeys.forEach(function (label) {
        var users = m.reactions[label];
        if (!users.length) return;
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'reaction' + (users.indexOf('me') !== -1 ? ' mine-react' : '');
        chip.textContent = label + ' ' + users.length;
        chip.title = users.join(', ');
        chip.addEventListener('click', function () { toggleReaction(m.id, label); });
        rWrap.appendChild(chip);
      });
      bubble.appendChild(rWrap);
    }

    var actions = document.createElement('div');
    actions.className = 'msg-actions';
    ['Like', 'Love', 'Haha'].forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.title = 'React ' + label;
      b.addEventListener('click', function () { toggleReaction(m.id, label); });
      actions.appendChild(b);
    });
    var replyBtn = document.createElement('button');
    replyBtn.type = 'button'; replyBtn.textContent = 'Reply';
    replyBtn.addEventListener('click', function () { startReply(m); });
    actions.appendChild(replyBtn);
    if (mine && editingId !== m.id) {
      var editBtn = document.createElement('button');
      editBtn.type = 'button'; editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', function () { editingId = m.id; renderMessages(); });
      actions.appendChild(editBtn);
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () { deleteMessage(m.id); });
      actions.appendChild(delBtn);
    }
    bubble.appendChild(actions);
    wrap.appendChild(bubble);
    els.messageList.appendChild(wrap);
  });
  if (!q) scrollToBottom();
}

function renderAll() {
  els.meName.textContent = state.username;
  renderRooms(); renderUsers(); renderMessages();
}

/* ---------------- actions ---------------- */
function switchRoom(id) {
  var room = findRoom(id);
  if (!room) return;
  state.activeRoom = id;
  room.unread = 0;
  replyTarget = null; editingId = null;
  els.replyBar.classList.add('hidden');
  els.sidebar.classList.remove('open');
  saveState(); renderAll();
}

function createRoom(name) {
  var clean = String(name || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  if (!clean) { setError('Room name cannot be empty. Use letters, numbers or dashes.'); return null; }
  if (findRoom(clean)) { setError('Room #' + clean + ' already exists.'); switchRoom(clean); return null; }
  var room = { id: clean, name: clean, unread: 0, messages: [] };
  state.rooms.push(room);
  setError('');
  saveState();
  switchRoom(clean);
  return room;
}

function addMessage(room, author, authorId, text, replyTo) {
  var m = { id: uid(), author: author, authorId: authorId, text: text,
            ts: Date.now(), edited: false,
            replyTo: replyTo ? { author: replyTo.authorId === 'me' ? state.username : replyTo.author,
                                 text: replyTo.text.slice(0, 120) } : null,
            reactions: {} };
  room.messages.push(m);
  if (room.id !== state.activeRoom) room.unread++;
  saveState();
  if (room.id === state.activeRoom) renderMessages();
  renderRooms();
  return m;
}

function sendMessage() {
  var text = els.messageInput.value.trim();
  if (!text) { setError('Message cannot be empty.'); return false; }
  if (text.length > MAX_LEN) { setError('Message is too long (max ' + MAX_LEN + ' characters).'); return false; }
  setError('');
  var room = activeRoom();
  addMessage(room, state.username, 'me', text, replyTarget);
  els.messageInput.value = '';
  replyTarget = null;
  els.replyBar.classList.add('hidden');
  scheduleBotReply(room, text);
  return true;
}

function startReply(m) {
  replyTarget = m;
  els.replyText.textContent = 'Replying to ' + (m.authorId === 'me' ? state.username : m.author) +
    ': ' + m.text.slice(0, 80);
  els.replyBar.classList.remove('hidden');
  els.messageInput.focus();
}

function saveEdit(id, newText) {
  var text = String(newText || '').trim();
  if (!text) { setError('Edited message cannot be empty.'); return; }
  var room = activeRoom();
  for (var i = 0; i < room.messages.length; i++) {
    if (room.messages[i].id === id && room.messages[i].authorId === 'me') {
      room.messages[i].text = text;
      room.messages[i].edited = true;
    }
  }
  editingId = null; setError('');
  saveState(); renderMessages();
}

function deleteMessage(id) {
  var room = activeRoom();
  room.messages = room.messages.filter(function (m) {
    return !(m.id === id && m.authorId === 'me');
  });
  if (editingId === id) editingId = null;
  saveState(); renderMessages(); renderRooms();
}

function toggleReaction(id, label) {
  var room = activeRoom();
  for (var i = 0; i < room.messages.length; i++) {
    var m = room.messages[i];
    if (m.id !== id) continue;
    if (!m.reactions) m.reactions = {};
    if (!m.reactions[label]) m.reactions[label] = [];
    var idx = m.reactions[label].indexOf('me');
    if (idx === -1) m.reactions[label].push('me');
    else m.reactions[label].splice(idx, 1);
    if (!m.reactions[label].length) delete m.reactions[label];
  }
  saveState(); renderMessages();
}

/* ---------------- simulated peers ---------------- */
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function botReplyText(userText) {
  var t = userText.toLowerCase();
  if (t.indexOf('hello') !== -1 || t.indexOf('hi ') === 0 || t === 'hi') return 'Hello ' + state.username + '! Good to see you here.';
  if (t.indexOf('?') !== -1) return pick(['Good question — my honest answer is yes, go for it.',
    'Hmm, I would say it depends, but mostly yes.', 'Ask me again after tea, but probably yes.']);
  if (t.indexOf('thank') !== -1) return 'Anytime, that is what this room is for.';
  if (t.indexOf('bye') !== -1) return 'Bye for now, see you in the next room.';
  if (Math.random() < 0.25) return pick(BOT_QUESTIONS);
  return pick(BOT_LINES);
}

function scheduleBotReply(room, userText) {
  var onlinePeers = PEERS.filter(function (p) { return p.status === 'online'; });
  var peer = pick(onlinePeers.length ? onlinePeers : PEERS);
  var typingDelay = 700 + Math.random() * 900;
  var replyDelay = typingDelay + 1100 + Math.random() * 1400;

  setTimeout(function () {
    if (room.id === state.activeRoom) {
      els.typingText.textContent = peer.name + ' is typing…';
      els.typingBar.classList.remove('hidden');
      scrollToBottom();
    }
  }, typingDelay);

  setTimeout(function () {
    els.typingBar.classList.add('hidden');
    addMessage(room, peer.name, peer.id, botReplyText(userText), null);
    /* a second peer sometimes reacts to the bot message */
    if (Math.random() < 0.35 && room.messages.length) {
      var last = room.messages[room.messages.length - 1];
      var label = pick(['Like', 'Love', 'Haha']);
      var other = pick(PEERS.filter(function (p) { return p.id !== peer.id; }));
      if (!last.reactions[label]) last.reactions[label] = [];
      if (last.reactions[label].indexOf(other.name) === -1) last.reactions[label].push(other.name);
      saveState();
      if (room.id === state.activeRoom) renderMessages();
    }
  }, replyDelay);
}

/* ambient peer chatter in other rooms -> unread counts */
function ambientTick() {
  var others = state.rooms.filter(function (r) { return r.id !== state.activeRoom; });
  if (others.length && Math.random() < 0.6) {
    var room = pick(others);
    var peer = pick(PEERS);
    addMessage(room, peer.name, peer.id, pick(BOT_LINES.concat(BOT_QUESTIONS)), null);
  }
  setTimeout(ambientTick, 45000 + Math.random() * 45000);
}

/* ---------------- events ---------------- */
els.composer.addEventListener('submit', function (e) {
  e.preventDefault();
  sendMessage();
});
els.messageInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
$('cancelReplyBtn').addEventListener('click', function () {
  replyTarget = null;
  els.replyBar.classList.add('hidden');
});
$('saveNameBtn').addEventListener('click', function () {
  var name = els.usernameInput.value.trim();
  if (!name) { setError('Name cannot be empty.'); return; }
  state.username = name.slice(0, 24);
  setError('');
  saveState(); renderAll();
});
els.usernameInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); $('saveNameBtn').click(); }
});
$('newRoomBtn').addEventListener('click', function () {
  els.newRoomBox.classList.toggle('hidden');
  if (!els.newRoomBox.classList.contains('hidden')) els.newRoomInput.focus();
});
$('createRoomBtn').addEventListener('click', function () {
  if (createRoom(els.newRoomInput.value)) {
    els.newRoomInput.value = '';
    els.newRoomBox.classList.add('hidden');
  }
});
els.newRoomInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); $('createRoomBtn').click(); }
});
els.searchInput.addEventListener('input', function () {
  searchQuery = els.searchInput.value;
  renderMessages();
});
$('menuBtn').addEventListener('click', function () {
  els.sidebar.classList.toggle('open');
});

/* ---------------- init ---------------- */
els.usernameInput.value = state.username === 'Guest' ? '' : state.username;
var startRoom = activeRoom();
startRoom.unread = 0;
renderAll();
setTimeout(ambientTick, 30000);

/* exposed for automated checks */
window.__chat153 = {
  getState: function () { return state; },
  sendMessage: sendMessage,
  createRoom: createRoom,
  switchRoom: switchRoom,
  addMessage: addMessage,
  toggleReaction: toggleReaction,
  deleteMessage: deleteMessage,
  saveEdit: saveEdit,
  botReplyText: botReplyText
};

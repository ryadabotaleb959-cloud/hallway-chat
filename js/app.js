// User interface: login -> lobby -> chat room.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const views = { login: $('#view-login'), lobby: $('#view-lobby'), chat: $('#view-chat') };
  const messagesEl = $('#messages');
  const input = $('#message-input');
  const state = { me: sessionStorage.getItem('me'), room: null, lastId: 0, roomUsers: [], typing: new Set(), typedAt: 0, timer: null };
  const show = (name) => Object.keys(views).forEach((k) => views[k].classList.toggle('hidden', k !== name));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function colorFor(name) {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)) % 360;
    return `hsl(${hash} 55% 32%)`;
  }

  function formatTime(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function addMessage(msg, instant) {
    const nearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 80;
    const item = el('div');

    if (!msg.username) {
      item.className = 'msg system';
      item.textContent = msg.body;
    } else {
      const mine = msg.username === state.me;
      item.className = `msg ${mine ? 'mine' : 'theirs'}`;

      const meta = el('div', 'meta');
      if (!mine) {
        const author = el('span', 'author', msg.username);
        author.style.color = colorFor(msg.username);
        meta.append(author);
      }
      meta.append(el('span', 'time', formatTime(msg.created_at * 1000)));
      item.append(meta, el('div', 'bubble', msg.body));
    }

    messagesEl.append(item);
    if (!instant && (nearBottom || msg.username === state.me)) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  }

  function renderUsers() {
    const list = $('#user-list');
    list.replaceChildren();
    state.roomUsers.forEach((name) => {
      const item = el('div');
      item.append(el('span', 'dot on'), name === state.me ? `${name} (you)` : name);
      list.append(item);
    });
    $('#user-count').textContent = state.roomUsers.length;
  }

  function renderTyping() {
    const names = [...state.typing];
    let text = '';
    if (names.length === 1) text = `${names[0]} is typing...`;
    else if (names.length === 2) text = `${names[0]} and ${names[1]} are typing...`;
    else if (names.length > 2) text = 'Several people are typing...';
    $('#typing').textContent = text;
  }

  function toLogin(message) {
    clearTimeout(state.timer);
    sessionStorage.clear();
    state.me = state.room = null;
    $('#login-error').textContent = message || '';
    show('login');
  }
  function handle(error) {
    if (error.status === 401) toLogin(error.message);
    else $('#typing').textContent = error.message;
  }
  function toLobby() {
    state.room = null;
    sessionStorage.removeItem('room');
    $('#lobby-user').textContent = state.me;
    show('lobby');
    refresh();
  }
  function enterRoom(id) {
    Api.call('join', { room: id }).then((res) => {
      state.room = id;
      state.lastId = 0;
      sessionStorage.setItem('room', id);
      $('#room-name').textContent = '# ' + res.room.name;
      messagesEl.textContent = '';
      show('chat');
      input.focus();
      refresh();
    }).catch(handle);
  }
  function renderRooms(rooms) {
    const list = $('#room-list');
    list.textContent = '';
    rooms.forEach((room) => {
      const button = el('button', 'room-row');
      button.type = 'button';
      const count = el('span', 'room-count');
      count.append(el('span', room.online > 0 ? 'dot on' : 'dot'), room.online + ' online');
      button.append(el('span', 'room-title', '# ' + room.name), count, el('span', 'room-desc', room.description));
      button.addEventListener('click', () => enterRoom(room.id));
      list.append(button);
    });
  }
  // AJAX polling: new messages, users and typing state of the current room
  function poll() {
    const room = state.room;
    const typing = Date.now() - state.typedAt < 1500 ? 1 : 0;
    return Api.call('poll', { room: room, after: state.lastId, typing: typing }).then((res) => {
      if (room !== state.room) return;
      res.messages.forEach((msg) => {
        if (Number(msg.id) <= state.lastId) return;
        addMessage(msg);
        state.lastId = Number(msg.id);
      });
      state.roomUsers = res.users.map((u) => u.username);
      state.typing = new Set(res.users.filter((u) => Number(u.typing) && u.username !== state.me).map((u) => u.username));
      renderUsers();
      renderTyping();
    });
  }
  // One timer only: every refresh cancels the previous one.
  function refresh() {
    clearTimeout(state.timer);
    const job = state.room ? poll() : Api.call('leave').then(Api.rooms).then(renderRooms);
    job.then(() => $('#conn-banner').classList.add('hidden'))
      .catch((error) => {
        if (error.status === 401) toLogin(error.message);
        else $('#conn-banner').classList.remove('hidden');
      })
      .then(() => {
        clearTimeout(state.timer);
        if (state.me) state.timer = setTimeout(refresh, 1500);
      });
  }
  $('#login-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = Validation.clean($('#username').value);
    const problem = Validation.username(name);
    $('#login-error').textContent = problem;
    if (problem) return;
    Api.call('login', { username: name }).then((res) => {
      state.me = res.username;
      sessionStorage.setItem('me', res.username);
      sessionStorage.setItem('token', res.token);
      toLobby();
    }).catch((error) => { $('#login-error').textContent = error.message; });
  });
  $('#composer').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    const problem = Validation.message(text);
    if (problem) { $('#typing').textContent = problem; return; }
    input.value = '';
    state.typedAt = 0;
    Api.call('send', { room: state.room, text: text }).then(refresh).catch((error) => {
      input.value = text;
      handle(error);
    });
  });
  input.addEventListener('input', () => { state.typedAt = input.value.trim() ? Date.now() : 0; });
  $('#back-btn').addEventListener('click', toLobby);
  document.querySelectorAll('.logout-btn').forEach((b) => {
    b.addEventListener('click', () => Api.call('logout').catch(() => {}).then(() => toLogin('')));
  });
  $('#users-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  // A page refresh keeps the session
  if (!state.me) show('login');
  else if (sessionStorage.getItem('room')) enterRoom(sessionStorage.getItem('room'));
  else toLobby();
}());

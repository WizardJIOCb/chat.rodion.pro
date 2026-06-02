const assetBase = document.currentScript?.src.includes("/src/") ? "./public/assets" : "./assets";
const asset = (name) => `${assetBase}/${name}`;

let currentUser = null;
let chats = [];
let messagesCache = {};
let activeChatId = null;
let chatSearch = "";
let draft = "";
let replyTo = null;
let pendingAttachments = [];
let pinnedOpen = true;
let sidebarOpen = true;
let theme = localStorage.getItem("telechat_theme") || "light";
let userSearchOpen = false;
let userSearchMode = "direct";
let userSearchQuery = "";
let userSearchResults = [];
let groupTitle = "";
let groupMembers = [];
let groupError = "";
let authMode = "login";
let authError = "";
let authLoading = false;
let loading = false;
let refreshBusy = false;

const quickReactions = ["👍", "❤️", "🔥"];
const root = document.getElementById("root");

const iconPaths = {
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  moon: '<path d="M12 3a6.8 6.8 0 0 0 8.8 8.8 8 8 0 1 1-8.8-8.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  search: '<path d="m21 21-4.35-4.35"/><circle cx="11" cy="11" r="7"/>',
  bell: '<path d="M10 20a2 2 0 0 0 4 0"/><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"/>',
  pin: '<path d="M12 17v5"/><path d="M9 3h6l1 7 3 3v2H5v-2l3-3Z"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.7.6 2.5a2 2 0 0 1-.5 2.1L8 9.5a16 16 0 0 0 6.5 6.5l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.6.5 2.5.6a2 2 0 0 1 1.7 2Z"/>',
  video: '<path d="m22 8-6 4 6 4Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  reply: '<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  imagePlus: '<path d="M16 5h6"/><path d="M19 2v6"/><rect x="3" y="5" width="14" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="m17 15-2.5-2.5a2 2 0 0 0-2.8 0L7 17"/>',
  paperclip: '<path d="m21.4 11.6-8.5 8.5a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 1 1-2.8-2.8l8.5-8.5"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  checkCheck: '<path d="m18 6-7.5 7.5-3-3"/><path d="m22 7-8 8-1.5-1.5"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
};

function icon(name, size = 20, className = "") {
  return `<svg class="svg-icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? ""}</svg>`;
}

function iconButton(action, title, name, extraClass = "", attrs = "") {
  return `<button class="icon-button ${extraClass}" type="button" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}" data-action="${action}" ${attrs}>${icon(name)}</button>`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
    return entities[char];
  });
}

function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function isMobile() {
  return window.matchMedia("(max-width: 780px)").matches;
}

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function activeChat() {
  return chats.find((c) => c.id === activeChatId) || chats[0] || null;
}

function activeMessages() {
  return activeChatId ? (messagesCache[activeChatId] || []) : [];
}

function formatSize(size) {
  if (!size) return "";
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / 1024 / 1024).toFixed(1)} МБ`;
}

function attachmentLabel(attachments = []) {
  if (!attachments.length) return "";
  const images = attachments.filter((a) => a.kind === "image").length;
  if (images) return images === 1 ? "Фото" : `Фото ${images}`;
  return "Вложение";
}

function avatarHtml(chat, small = false) {
  const src = chat && chat.avatar ? chat.avatar : asset("avatar-design.png");
  const online = chat && chat.online;
  return `
    <span class="avatar ${small ? "avatar--small" : ""}" style="--accent: ${chat && chat.accent ? chat.accent : "#229ed9"}">
      <img src="${escapeHtml(src)}" alt="" />
      ${online ? '<span class="avatar__status"></span>' : ""}
    </span>
  `;
}

function attachmentView(attachment) {
  if (!attachment) return "";
  if (attachment.kind === "image" && attachment.url) {
    return `
      <figure class="attachment attachment--image">
        <img src="${escapeHtml(attachment.url)}" alt="${escapeHtml(attachment.name || "")}" />
        <figcaption>${escapeHtml(attachment.name || "image")}</figcaption>
      </figure>
    `;
  }
  if (attachment.kind === "voice") {
    const bars = [14, 24, 18, 34, 22, 30, 16, 28, 36, 20, 26, 14, 32, 18, 24, 16];
    return `
      <div class="attachment attachment--voice">
        <span class="voice-button">${icon("volume", 18)}</span>
        <span class="voice-wave">${bars.map((bar) => `<span style="height:${bar}px"></span>`).join("")}</span>
        <span class="voice-duration">${escapeHtml(attachment.duration || "0:00")}</span>
      </div>
    `;
  }
  return `
    <div class="attachment attachment--file">
      <span class="file-icon">${icon("file", 22)}</span>
      <span class="file-copy">
        <strong>${escapeHtml(attachment.name || "file")}</strong>
        <span>${escapeHtml(formatSize(attachment.size) || attachment.mime || "Файл")}</span>
      </span>
      ${
        attachment.url
          ? `<a class="icon-button icon-button--ghost" href="${escapeHtml(attachment.url)}" download="${escapeHtml(attachment.name || "file")}" title="Скачать" aria-label="Скачать">${icon("download", 17)}</a>`
          : `<button class="icon-button icon-button--ghost" type="button" title="Скачать">${icon("download", 17)}</button>`
      }
    </div>
  `;
}

async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || "Request failed" };
  }
  if (!res.ok) {
    const msg = data.error || `Ошибка ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function checkSession() {
  try {
    const { user } = await apiFetch("/api/me");
    currentUser = user || null;
    return Boolean(user);
  } catch {
    currentUser = null;
    return false;
  }
}

async function doLogin(username, password) {
  authLoading = true;
  authError = "";
  render();
  try {
    const { user } = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: username.trim(), password }),
    });
    currentUser = user;
    authError = "";
    await loadChats();
    if (chats.length) selectChat(chats[0].id);
  } catch (e) {
    authError = e.message || "Ошибка входа";
  }
  authLoading = false;
  render();
}

async function doRegister(username, displayName, password) {
  authLoading = true;
  authError = "";
  render();
  try {
    const { user } = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username: username.trim(),
        displayName: displayName.trim() || username.trim(),
        password,
      }),
    });
    currentUser = user;
    authError = "";
    await loadChats();
  } catch (e) {
    authError = e.message || "Ошибка регистрации";
  }
  authLoading = false;
  render();
}

async function doLogout() {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch {}
  currentUser = null;
  chats = [];
  messagesCache = {};
  activeChatId = null;
  userSearchOpen = false;
  render();
}

async function loadChats() {
  loading = true;
  renderChatList();
  try {
    const res = await apiFetch("/api/chats");
    chats = res.chats || [];
  } catch (e) {
    console.warn("loadChats failed", e);
    chats = chats.length ? chats : [];
  }
  loading = false;
  renderChatList();
}

async function loadMessages(chatId) {
  if (!chatId) return;
  try {
    const res = await apiFetch(`/api/chats/${chatId}/messages`);
    const nextMessages = res.messages || [];
    const previous = JSON.stringify(messagesCache[chatId] || []);
    const next = JSON.stringify(nextMessages);
    if (previous !== next) {
      messagesCache[chatId] = nextMessages;
      if (activeChatId === chatId) renderMessages();
    }
  } catch (e) {
    if (!messagesCache[chatId]) messagesCache[chatId] = [];
  }
}

async function sendMessage() {
  const text = draft.trim();
  const attachments = pendingAttachments;
  if (!activeChatId || (!text && !attachments.length)) return;
  const chatId = activeChatId;
  const tempId = "tmp-" + makeId();
  const reply = replyTo;
  const optimistic = {
    id: tempId,
    chatId,
    mine: true,
    author: currentUser?.displayName || "Вы",
    text,
    time: "сейчас",
    status: "sent",
    attachments,
    replyTo: reply,
    reactions: [],
  };
  messagesCache[chatId] = [...(messagesCache[chatId] || []), optimistic];
  const oldDraft = draft;
  const oldAttachments = pendingAttachments;
  draft = "";
  pendingAttachments = [];
  replyTo = null;
  renderComposer();
  renderMessages();

  try {
    const res = await apiFetch(`/api/chats/${chatId}/messages`, {
      method: "POST",
      body: JSON.stringify({ text, attachments, replyTo: reply?.id || null }),
    });
    if (res.message) {
      messagesCache[chatId] = (messagesCache[chatId] || []).map((m) =>
        m.id === tempId ? res.message : m,
      );
    }
    await loadChats();
    renderMessages();
    renderComposer();
  } catch (e) {
    messagesCache[chatId] = (messagesCache[chatId] || []).filter((m) => m.id !== tempId);
    draft = oldDraft;
    pendingAttachments = oldAttachments;
    replyTo = reply;
    renderComposer();
    renderMessages();
    alert("Не удалось отправить сообщение: " + e.message);
  }
}

async function startDirectChat(otherId) {
  try {
    const res = await apiFetch("/api/chats/direct", {
      method: "POST",
      body: JSON.stringify({ userId: otherId }),
    });
    await loadChats();
    if (res.chat && res.chat.id) {
      selectChat(res.chat.id);
    }
    closeUserSearch();
  } catch (e) {
    alert("Не удалось открыть чат: " + e.message);
  }
}

async function searchUsers(q) {
  const query = (q || "").trim();
  if (!query) {
    userSearchResults = [];
    renderUserSearchResults();
    return;
  }
  try {
    const res = await apiFetch(`/api/users/search?q=${encodeURIComponent(query)}`);
    userSearchResults = res.users || [];
  } catch (e) {
    userSearchResults = [];
  }
  renderUserSearchResults();
}

async function createGroupChat() {
  groupError = "";
  const title = groupTitle.trim();
  if (title.length < 2) {
    groupError = "Название группы слишком короткое";
    renderUserSearchResults();
    return;
  }
  try {
    const res = await apiFetch("/api/groups", {
      method: "POST",
      body: JSON.stringify({ title, memberIds: groupMembers.map((u) => u.id) }),
    });
    await loadChats();
    if (res.chat?.id) selectChat(res.chat.id);
    closeUserSearch();
  } catch (e) {
    groupError = e.message || "Не удалось создать группу";
    renderUserSearchResults();
  }
}

function toggleGroupMember(userId) {
  const user = userSearchResults.find((u) => u.id === userId);
  if (!user) return;
  if (groupMembers.some((u) => u.id === userId)) {
    groupMembers = groupMembers.filter((u) => u.id !== userId);
  } else {
    groupMembers = [...groupMembers, user];
  }
  renderUserSearchResults();
}

function removeGroupMember(userId) {
  groupMembers = groupMembers.filter((u) => u.id !== userId);
  renderUserSearchResults();
}

function selectChat(chatId) {
  activeChatId = chatId;
  replyTo = null;
  draft = "";
  pendingAttachments = [];
  if (isMobile()) sidebarOpen = false;
  if (!messagesCache[chatId]) messagesCache[chatId] = [];
  updateShell();
  renderChatList();
  renderHeader();
  renderPinned();
  renderMessages();
  renderComposer();
  loadMessages(chatId);
}

function openUserSearch() {
  userSearchOpen = true;
  userSearchMode = "direct";
  userSearchQuery = "";
  userSearchResults = [];
  groupTitle = "";
  groupMembers = [];
  groupError = "";
  render();
  setTimeout(() => {
    const input = document.getElementById("user-search-input");
    if (input) input.focus();
  }, 50);
}

function closeUserSearch() {
  userSearchOpen = false;
  userSearchQuery = "";
  userSearchResults = [];
  groupTitle = "";
  groupMembers = [];
  groupError = "";
  render();
}

function updateShell() {
  const shell = document.getElementById("app-shell");
  if (!shell) return;
  shell.dataset.theme = theme;
  shell.classList.toggle("sidebar-open", sidebarOpen);
}

function renderAuth() {
  const isLogin = authMode === "login";
  return `
    <div class="auth-screen" data-theme="${theme}">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-logo">Telechat</div>
          <div class="auth-sub">Чат с регистрацией и поиском пользователей</div>
        </div>

        <div class="auth-tabs">
          <button class="auth-tab ${isLogin ? "active" : ""}" data-action="auth-mode" data-mode="login">Вход</button>
          <button class="auth-tab ${!isLogin ? "active" : ""}" data-action="auth-mode" data-mode="register">Регистрация</button>
        </div>

        <form id="auth-form" class="auth-form">
          <label class="auth-field">
            <span>Логин</span>
            <input id="auth-username" type="text" autocomplete="username" placeholder="ivan_ivanov или mail@example.com" required minlength="3" maxlength="120" />
          </label>

          ${!isLogin ? `
            <label class="auth-field">
              <span>Отображаемое имя</span>
              <input id="auth-display" type="text" placeholder="Иван Иванов" maxlength="60" />
            </label>
          ` : ""}

          <label class="auth-field">
            <span>Пароль</span>
            <input id="auth-password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" placeholder="••••••••" required minlength="6" />
          </label>

          ${authError ? `<div class="auth-error">${escapeHtml(authError)}</div>` : ""}

          <button class="auth-submit" type="submit" ${authLoading ? "disabled" : ""}>
            ${authLoading ? "Подождите..." : (isLogin ? "Войти" : "Зарегистрироваться")}
          </button>
        </form>

        <div class="auth-hint">
          Логин: email или 3–24 символа, a-z, 0-9, _<br>
          Пароль минимум 6 символов
        </div>
      </div>
    </div>
  `;
}

function renderMainShell() {
  const userName = currentUser ? currentUser.displayName || currentUser.username : "";
  const userAvatar = currentUser && currentUser.avatar ? currentUser.avatar : asset("avatar-design.png");

  return `
    <main class="app-shell ${sidebarOpen ? "sidebar-open" : ""}" data-theme="${theme}" id="app-shell">
      <aside class="sidebar">
        <header class="sidebar__top">
          ${iconButton("menu", "Меню", "menu")}
          <div class="sidebar__brand">
            <strong>Telechat</strong>
          </div>
          <button class="icon-button" type="button" title="Новая переписка" aria-label="Новая переписка" data-action="new-chat">
            ${icon("plus", 18)}
          </button>
          <button class="icon-button" type="button" title="Тема" aria-label="Тема" data-action="theme" id="theme-button"></button>
        </header>

        <div class="sidebar__me">
          <img class="sidebar__me-avatar" src="${escapeHtml(userAvatar)}" alt="" />
          <div class="sidebar__me-info">
            <strong>${escapeHtml(userName)}</strong>
            <span>@${escapeHtml(currentUser?.username || "")}</span>
          </div>
          <button class="icon-button" type="button" title="Выйти" aria-label="Выйти" data-action="logout">
            ${icon("logout", 18)}
          </button>
        </div>

        <label class="search-field">
          ${icon("search", 17)}
          <input id="chat-search" value="${escapeHtml(chatSearch)}" placeholder="Поиск чатов" autocomplete="off" />
        </label>

        <nav class="chat-list" id="chat-list" aria-label="Диалоги"></nav>
      </aside>

      <section class="chat-panel">
        <header class="chat-header" id="chat-header"></header>
        <div id="pinned-slot"></div>
        <div class="messages" id="messages" aria-live="polite"></div>
        <form class="composer" id="composer"></form>
      </section>
    </main>

    ${userSearchOpen ? renderUserSearchModal() : ""}
  `;
}

function renderUserSearchModal() {
  return `
    <div class="modal-backdrop" data-theme="${theme}" data-action="close-user-search">
      <div class="modal" onclick="event.stopImmediatePropagation()">
        <div class="modal__header">
          <strong>Новая переписка</strong>
          ${iconButton("close-user-search", "Закрыть", "x")}
        </div>
        <div class="modal-tabs">
          <button class="modal-tab ${userSearchMode === "direct" ? "active" : ""}" type="button" data-action="new-chat-mode" data-mode="direct">Диалог</button>
          <button class="modal-tab ${userSearchMode === "group" ? "active" : ""}" type="button" data-action="new-chat-mode" data-mode="group">Группа</button>
        </div>
        ${
          userSearchMode === "group"
            ? `<label class="auth-field modal-field">
                <span>Название группы</span>
                <input id="group-title" type="text" value="${escapeHtml(groupTitle)}" placeholder="Команда проекта" maxlength="80" />
              </label>`
            : ""
        }
        <div class="search-field" style="margin: 12px 0;">
          ${icon("search", 17)}
          <input id="user-search-input" type="text" value="${escapeHtml(userSearchQuery)}" placeholder="Имя или логин" autocomplete="off" />
        </div>
        <div class="user-search-results" id="user-search-results"></div>
        <div class="modal__hint">${userSearchMode === "group" ? "Выберите участников и создайте группу" : "Начните вводить имя — результаты появятся автоматически"}</div>
      </div>
    </div>
  `;
}

function renderUserSearchResults() {
  const container = document.getElementById("user-search-results");
  if (!container) return;

  const selected = userSearchMode === "group" && groupMembers.length
    ? `<div class="selected-members">${groupMembers
        .map(
          (u) =>
            `<button class="selected-member" type="button" data-action="remove-group-member" data-user-id="${u.id}">${escapeHtml(u.displayName)} ${icon("x", 13)}</button>`,
        )
        .join("")}</div>`
    : "";
  const groupActions = userSearchMode === "group"
    ? `<div class="group-actions">
        ${groupError ? `<div class="auth-error">${escapeHtml(groupError)}</div>` : ""}
        <button class="btn btn-primary" type="button" data-action="create-group">Создать группу</button>
      </div>`
    : "";

  if (!userSearchQuery.trim()) {
    container.innerHTML = `${selected}<div class="user-search-empty">Введите запрос для поиска пользователей</div>${groupActions}`;
    return;
  }
  if (!userSearchResults.length) {
    container.innerHTML = `${selected}<div class="user-search-empty">Никого не найдено</div>${groupActions}`;
    return;
  }

  container.innerHTML = `
    ${selected}
    ${userSearchResults
      .map((u) => {
        const inGroup = groupMembers.some((member) => member.id === u.id);
        return `
        <div class="user-row">
          <span class="avatar avatar--small" style="--accent:#229ed9">
            <img src="${escapeHtml(u.avatar || asset("avatar-design.png"))}" alt="" />
          </span>
          <div class="user-row__info">
            <strong>${escapeHtml(u.displayName)}</strong>
            <span>@${escapeHtml(u.username)}</span>
          </div>
          ${
            userSearchMode === "group"
              ? `<button class="btn ${inGroup ? "" : "btn-primary"}" type="button" data-action="toggle-group-member" data-user-id="${u.id}">${inGroup ? "Убрать" : "Добавить"}</button>`
              : `<button class="btn btn-primary" type="button" data-action="start-direct" data-user-id="${u.id}">Написать</button>`
          }
        </div>
      `;
      })
      .join("")}
    ${groupActions}
  `;
}

function renderThemeButton() {
  const button = document.getElementById("theme-button");
  if (!button) return;
  button.title = theme === "light" ? "Темная тема" : "Светлая тема";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = theme === "light" ? icon("moon") : icon("sun");
}

function renderChatList() {
  const list = document.getElementById("chat-list");
  if (!list) return;

  const q = chatSearch.trim().toLowerCase();
  let filtered = chats;
  if (q) {
    filtered = chats.filter((c) =>
      [c.title, c.subtitle, c.lastMessage].some((v) => (v || "").toLowerCase().includes(q)),
    );
  }

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${q ? "Ничего не найдено" : "Нет чатов. Начните с поиска пользователей!"}</div>`;
    return;
  }

  list.innerHTML = filtered
    .map((chat) => {
      const isActive = chat.id === activeChatId;
      const accent = chat.accent || "#229ed9";
      return `
        <button
          class="chat-row ${isActive ? "chat-row--active" : ""}"
          type="button"
          data-action="select-chat"
          data-chat-id="${chat.id}"
          style="--accent: ${accent}"
        >
          ${avatarHtml(chat)}
          <span class="chat-row__main">
            <span class="chat-row__title">
              <strong>${escapeHtml(chat.title || "Чат")}</strong>
              <span>${escapeHtml(chat.time || "")}</span>
            </span>
            <span class="chat-row__preview">
              ${chat.muted ? icon("bell", 13) : ""}
              ${chat.pinned ? icon("pin", 13) : ""}
              <span>${escapeHtml(chat.lastMessage || "Новый чат")}</span>
            </span>
          </span>
          ${chat.unread ? `<span class="badge">${chat.unread}</span>` : ""}
        </button>
      `;
    })
    .join("");
}

function renderHeader() {
  const header = document.getElementById("chat-header");
  if (!header) return;
  const chat = activeChat();
  if (!chat) {
    header.innerHTML = `<div class="chat-header__identity"><strong>Выберите чат</strong></div>`;
    return;
  }

  header.innerHTML = `
    ${iconButton("open-sidebar", "Назад", "chevronLeft", "chat-header__back")}
    ${avatarHtml(chat, true)}
    <div class="chat-header__identity">
      <strong>${escapeHtml(chat.title || "Чат")}</strong>
      <span>${escapeHtml(chat.subtitle || "")}</span>
    </div>
    <div class="chat-header__actions">
      ${iconButton("refresh-chat", "Обновить сообщения", "search")}
      ${iconButton("call", "Звонок", "phone")}
      ${iconButton("video", "Видео", "video")}
      ${iconButton("toggle-pinned", "Закреп", "pin", pinnedOpen ? "icon-button--active" : "")}
      ${iconButton("more", "Ещё", "more")}
    </div>
  `;
}

function renderPinned() {
  const slot = document.getElementById("pinned-slot");
  if (!slot) return;
  const chat = activeChat();
  if (!pinnedOpen || !chat || !chat.pinnedText) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <div class="pinned-bar">
      ${icon("pin", 16)}
      <span>${escapeHtml(chat.pinnedText)}</span>
      ${iconButton("close-pinned", "Закрыть", "x", "icon-button--inline")}
    </div>
  `;
}

function messageCard(message) {
  const attachments = message.attachments || [];
  const replyText = message.text || attachmentLabel(attachments);
  const isMine = !!message.mine;
  return `
    <article class="message ${isMine ? "message--mine" : "message--theirs"}">
      <div class="bubble">
        ${!isMine && activeChat()?.type === "group" ? `<strong class="message-author">${escapeHtml(message.author || "")}</strong>` : ""}
        ${
          message.replyTo
            ? `<div class="reply-ref"><strong>${escapeHtml(message.replyTo.author)}</strong><span>${escapeHtml(message.replyTo.text)}</span></div>`
            : ""
        }
        ${attachments.map(attachmentView).join("")}
        ${message.text ? `<p>${escapeHtml(message.text)}</p>` : ""}
        <footer class="message-meta">
          ${message.edited ? "<span>изм.</span>" : ""}
          <time>${escapeHtml(message.time || formatTime(message.createdAt))}</time>
          ${isMine ? icon("checkCheck", 15, message.status === "read" ? "read" : "") : ""}
        </footer>
        <div class="message-tools">
          <button class="icon-button icon-button--mini" type="button" title="Ответить" data-action="reply" data-message-id="${message.id}" data-reply-text="${escapeHtml(replyText)}" data-reply-author="${escapeHtml(message.author || "Сообщение")}">
            ${icon("reply", 14)}
          </button>
          ${quickReactions
            .map(
              (emoji) => `<button class="reaction-pick" type="button" data-action="toggle-reaction" data-message-id="${message.id}" data-emoji="${emoji}">${emoji}</button>`,
            )
            .join("")}
        </div>
      </div>
      ${
        message.reactions && message.reactions.length
          ? `<div class="reaction-row">${message.reactions
              .map(
                (r) => `<button class="reaction-chip ${r.active ? "reaction-chip--active" : ""}" data-action="toggle-reaction" data-message-id="${message.id}" data-emoji="${r.emoji}"><span>${r.emoji}</span><span>${r.count}</span></button>`,
              )
              .join("")}</div>`
          : ""
      }
    </article>
  `;
}

function renderMessages() {
  const panel = document.getElementById("messages");
  if (!panel) return;
  const messages = activeMessages();
  panel.innerHTML = `
    ${
      messages.length
        ? messages.map(messageCard).join("")
        : `<div class="empty-state">${loading ? "Загрузка..." : "Пока нет сообщений. Напишите первым!"}</div>`
    }
    <div id="messages-end"></div>
  `;
  const end = document.getElementById("messages-end");
  if (end) end.scrollIntoView({ block: "end", behavior: "smooth" });
}

function renderComposer() {
  const composer = document.getElementById("composer");
  if (!composer) return;
  const canSend = draft.trim().length > 0 || pendingAttachments.length > 0;
  composer.innerHTML = `
    ${
      replyTo
        ? `<div class="composer__reply">${icon("reply", 15)}<span><strong>${escapeHtml(replyTo.author)}</strong> ${escapeHtml(replyTo.text)}</span>${iconButton("clear-reply", "Отмена", "x", "icon-button--inline")}</div>`
        : ""
    }
    ${
      pendingAttachments.length
        ? `<div class="pending-list">${pendingAttachments
            .map(
              (item) => `
                <span class="pending-item">
                  ${icon(item.kind === "image" ? "image" : "file", 16)}
                  <span>${escapeHtml(item.name)}</span>
                  ${iconButton("remove-attachment", "Убрать", "x", "icon-button--inline", `data-attachment-id="${escapeHtml(item.id)}"`)}
                </span>
              `,
            )
            .join("")}</div>`
        : ""
    }
    <div class="composer__row">
      <label class="icon-button composer__attach" title="Прикрепить файл" aria-label="Прикрепить файл">
        ${icon("paperclip", 20)}
        <input id="attachment-input" type="file" multiple />
      </label>
      <label class="composer__input">
        ${icon("smile", 20)}
        <textarea id="composer-text" rows="1" placeholder="Сообщение">${escapeHtml(draft)}</textarea>
      </label>
      <button class="send-button" id="primary-send" type="button" title="${canSend ? "Отправить" : "Голосовое (не доступно)"}">
        ${icon(canSend ? "send" : "mic", 20)}
      </button>
      <button class="icon-button composer__heart" type="button" title="Лайк" data-action="quick-heart">${icon("heart", 20)}</button>
    </div>
  `;

  const ta = document.getElementById("composer-text");
  if (ta) {
    autoResizeTextarea(ta);
    ta.oninput = () => {
      draft = ta.value;
      autoResizeTextarea(ta);
      updateSendButton();
    };
    ta.onkeydown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    };
  }
  const fileInput = document.getElementById("attachment-input");
  if (fileInput) {
    fileInput.onchange = () => {
      handleAttachmentFiles([...fileInput.files]);
      fileInput.value = "";
    };
  }
  updateSendButton();
}

function updateSendButton() {
  const btn = document.getElementById("primary-send");
  if (!btn) return;
  const can = draft.trim().length > 0 || pendingAttachments.length > 0;
  btn.onclick = can ? () => sendMessage() : null;
  btn.title = can ? "Отправить" : "Голосовое (не доступно)";
  btn.innerHTML = icon(can ? "send" : "mic", 20);
  btn.style.opacity = can ? "1" : "0.6";
  btn.style.cursor = can ? "pointer" : "default";
}

function autoResizeTextarea(ta) {
  if (!ta) return;
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight, 116) + "px";
}

async function fileToAttachment(file) {
  const maxFileBytes = 2.8 * 1024 * 1024;
  if (file.size > maxFileBytes) {
    throw new Error(`${file.name}: файл больше ${formatSize(maxFileBytes)}`);
  }
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`${file.name}: не удалось прочитать файл`));
    reader.readAsDataURL(file);
  });
  return {
    id: makeId(),
    kind: file.type.startsWith("image/") ? "image" : "file",
    name: file.name || "attachment",
    size: file.size,
    mime: file.type,
    url,
  };
}

async function handleAttachmentFiles(files) {
  if (!files.length) return;
  const room = Math.max(0, 8 - pendingAttachments.length);
  const selected = files.slice(0, room);
  if (!selected.length) {
    alert("Можно прикрепить не больше 8 файлов");
    return;
  }
  try {
    const attachments = await Promise.all(selected.map(fileToAttachment));
    pendingAttachments = [...pendingAttachments, ...attachments];
    renderComposer();
  } catch (e) {
    alert(e.message || "Не удалось добавить вложение");
  }
}

function removeAttachment(id) {
  pendingAttachments = pendingAttachments.filter((item) => item.id !== id);
  renderComposer();
}

async function toggleReaction(messageId, emoji) {
  if (!activeChatId) return;
  const list = messagesCache[activeChatId] || [];
  const previous = list;
  messagesCache[activeChatId] = list.map((m) => {
    if (m.id !== messageId) return m;
    const reactions = m.reactions ? [...m.reactions] : [];
    const idx = reactions.findIndex((r) => r.emoji === emoji);
    if (idx === -1) {
      reactions.push({ emoji, count: 1, active: true });
    } else {
      const r = reactions[idx];
      if (r.active) {
        r.count = Math.max(0, r.count - 1);
        r.active = false;
      } else {
        r.count++;
        r.active = true;
      }
      if (r.count === 0) reactions.splice(idx, 1);
    }
    return { ...m, reactions };
  });
  renderMessages();
  try {
    const result = await apiFetch(`/api/messages/${messageId}/reactions`, {
      method: "POST",
      body: JSON.stringify({ emoji }),
    });
    messagesCache[activeChatId] = (messagesCache[activeChatId] || []).map((m) =>
      m.id === messageId ? { ...m, reactions: result.reactions || [] } : m,
    );
    renderMessages();
  } catch (e) {
    messagesCache[activeChatId] = previous;
    renderMessages();
    alert("Не удалось поставить реакцию: " + e.message);
  }
}

function updateThemeButton() {
  const b = document.getElementById("theme-button");
  if (!b) return;
  b.innerHTML = theme === "light" ? icon("moon") : icon("sun");
  b.title = theme === "light" ? "Тёмная тема" : "Светлая тема";
}

function attachGlobalListeners() {
  // click delegation
  document.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    // close modals on backdrop
    if (target.classList.contains("modal-backdrop")) {
      if (userSearchOpen) closeUserSearch();
      return;
    }

    const btn = target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "theme") {
      theme = theme === "light" ? "dark" : "light";
      localStorage.setItem("telechat_theme", theme);
      updateShell();
      updateThemeButton();
    }
    if (action === "logout") doLogout();
    if (action === "new-chat") openUserSearch();
    if (action === "close-user-search") closeUserSearch();
    if (action === "new-chat-mode") {
      userSearchMode = btn.dataset.mode || "direct";
      groupError = "";
      render();
      setTimeout(() => document.getElementById("user-search-input")?.focus(), 30);
    }
    if (action === "select-chat") {
      selectChat(btn.dataset.chatId);
    }
    if (action === "open-sidebar") {
      sidebarOpen = true;
      updateShell();
    }
    if (action === "refresh-chat" && activeChatId) {
      loadMessages(activeChatId);
      loadChats();
    }
    if (action === "toggle-pinned") {
      pinnedOpen = !pinnedOpen;
      renderHeader();
      renderPinned();
    }
    if (action === "close-pinned") {
      pinnedOpen = false;
      renderHeader();
      renderPinned();
    }
    if (action === "start-direct") {
      startDirectChat(btn.dataset.userId);
    }
    if (action === "toggle-group-member") {
      toggleGroupMember(btn.dataset.userId);
    }
    if (action === "remove-group-member") {
      removeGroupMember(btn.dataset.userId);
    }
    if (action === "create-group") {
      createGroupChat();
    }
    if (action === "auth-mode") {
      authMode = btn.dataset.mode;
      authError = "";
      render();
    }
    if (action === "reply") {
      replyTo = {
        id: btn.dataset.messageId,
        author: btn.dataset.replyAuthor || "Сообщение",
        text: btn.dataset.replyText || "",
      };
      renderComposer();
      document.getElementById("composer-text")?.focus();
    }
    if (action === "clear-reply") {
      replyTo = null;
      renderComposer();
    }
    if (action === "toggle-reaction") {
      toggleReaction(btn.dataset.messageId, btn.dataset.emoji);
    }
    if (action === "remove-attachment") {
      removeAttachment(btn.dataset.attachmentId);
    }
    if (action === "quick-heart") {
      draft = "❤️";
      const ta = document.getElementById("composer-text");
      if (ta) {
        ta.value = draft;
        autoResizeTextarea(ta);
      }
      renderComposer();
    }
  });

  // input for chat search (live)
  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "chat-search") {
      chatSearch = t.value;
      renderChatList();
    }
    if (t.id === "user-search-input") {
      userSearchQuery = t.value;
      // debounce search
      clearTimeout(window.__usTimer);
      window.__usTimer = setTimeout(() => searchUsers(userSearchQuery), 220);
    }
    if (t.id === "group-title") {
      groupTitle = t.value;
      groupError = "";
    }
  });

  // auth form submit
  document.addEventListener("submit", async (ev) => {
    if (ev.target.id !== "auth-form") return;
    ev.preventDefault();
    const u = document.getElementById("auth-username")?.value || "";
    const p = document.getElementById("auth-password")?.value || "";
    const d = document.getElementById("auth-display")?.value || "";
    if (authMode === "login") {
      await doLogin(u, p);
    } else {
      await doRegister(u, d, p);
    }
  });

  document.addEventListener("dragover", (e) => {
    if (!currentUser || !activeChatId) return;
    e.preventDefault();
    document.getElementById("composer")?.classList.add("composer--dragging");
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.getElementById("composer")?.classList.remove("composer--dragging");
  });
  document.addEventListener("drop", (e) => {
    if (!currentUser || !activeChatId) return;
    e.preventDefault();
    document.getElementById("composer")?.classList.remove("composer--dragging");
    handleAttachmentFiles([...e.dataTransfer.files]);
  });

  // keyboard global
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (userSearchOpen) closeUserSearch();
      if (replyTo) {
        replyTo = null;
        renderComposer();
      }
    }
  });
}

function attachListeners() {
  // re-attach per render for dynamic parts
  const ta = document.getElementById("composer-text");
  if (ta) {
    ta.oninput = () => {
      draft = ta.value;
      autoResizeTextarea(ta);
      updateSendButton();
    };
  }
}

async function refreshActiveChat() {
  if (refreshBusy || !currentUser || !activeChatId || document.visibilityState !== "visible") return;
  refreshBusy = true;
  try {
    await Promise.all([loadMessages(activeChatId), loadChats()]);
  } finally {
    refreshBusy = false;
  }
}

async function initApp() {
  const ok = await checkSession();
  if (ok && currentUser) {
    await loadChats();
    if (chats.length > 0 && !activeChatId) {
      activeChatId = chats[0].id;
      await loadMessages(activeChatId);
    }
  }
  render();
  updateThemeButton();

  setInterval(() => {
    refreshActiveChat();
  }, 6000);
}

function render() {
  if (!root) return;
  if (!currentUser) {
    root.innerHTML = renderAuth();
  } else {
    root.innerHTML = renderMainShell();
    renderThemeButton();
    renderChatList();
    renderHeader();
    renderPinned();
    renderMessages();
    renderComposer();
    if (userSearchOpen) {
      // results container populated after
      setTimeout(() => renderUserSearchResults(), 10);
    }
  }
  attachListeners();
}

// kick off
initApp();

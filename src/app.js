const assetBase = document.currentScript?.src.includes("/src/") ? "./public/assets" : "./assets";
const asset = (name) => `${assetBase}/${name}`;

let chats = [
  {
    id: "team",
    title: "Команда продукта",
    subtitle: "5 участников",
    avatar: asset("avatar-design.png"),
    accent: "#229ed9",
    time: "12:48",
    lastMessage: "Финальный макет уже в чате",
    online: true,
    pinned: true,
    unread: 3,
    tags: ["work", "design", "product"],
    pinnedText: "Релизный чеклист: тексты, иконки, файлы, smoke.",
  },
  {
    id: "alina",
    title: "Алина",
    subtitle: "в сети",
    avatar: asset("avatar-alina.png"),
    accent: "#f47f59",
    time: "11:20",
    lastMessage: "Скину фото после созвона",
    online: true,
    tags: ["friend", "photo"],
    pinnedText: "Не забыть отправить фото из галереи.",
  },
  {
    id: "nikita",
    title: "Никита",
    subtitle: "был недавно",
    avatar: asset("avatar-nikita.png"),
    accent: "#21b58f",
    time: "Вчера",
    lastMessage: "Документ на согласовании",
    muted: true,
    tags: ["docs", "files"],
  },
  {
    id: "family",
    title: "Семья",
    subtitle: "3 участника",
    avatar: asset("avatar-family.png"),
    accent: "#8f55cc",
    time: "Пт",
    lastMessage: "Голосовое 0:12",
    unread: 1,
    tags: ["family", "voice"],
  },
];

const messagesByChat = {
  team: [
    {
      id: "m1",
      chatId: "team",
      mine: false,
      author: "Даша",
      text: "Я обновила шапку и состояния пустого поиска.",
      time: "12:31",
      reactions: [{ emoji: "🔥", count: 2 }],
    },
    {
      id: "m2",
      chatId: "team",
      mine: true,
      author: "Вы",
      text: "Супер. Добавил превью файлов и быструю отправку картинок.",
      time: "12:35",
      status: "read",
      replyTo: {
        author: "Даша",
        text: "Я обновила шапку и состояния пустого поиска.",
      },
      reactions: [{ emoji: "👍", count: 1, active: true }],
    },
    {
      id: "m3",
      chatId: "team",
      mine: false,
      author: "Илья",
      text: "Финальный макет уже в чате",
      time: "12:48",
      attachments: [
        {
          id: "a1",
          kind: "image",
          name: "dashboard-preview.png",
          size: 1260000,
          url: asset("sample-photo.png"),
        },
      ],
    },
  ],
  alina: [
    {
      id: "a1",
      chatId: "alina",
      mine: false,
      author: "Алина",
      text: "Поймала красивый свет у рабочего стола.",
      time: "11:18",
      attachments: [
        {
          id: "photo-1",
          kind: "image",
          name: "morning-light.png",
          size: 980000,
          url: asset("sample-photo.png"),
        },
      ],
    },
    {
      id: "a2",
      chatId: "alina",
      mine: true,
      author: "Вы",
      text: "Отлично, оставим это как обложку.",
      time: "11:20",
      status: "read",
    },
  ],
  nikita: [
    {
      id: "n1",
      chatId: "nikita",
      mine: false,
      author: "Никита",
      text: "Проверь последнюю страницу, там новая смета.",
      time: "Вчера",
      attachments: [
        {
          id: "doc-1",
          kind: "file",
          name: "contract-v4.pdf",
          size: 2420000,
          mime: "application/pdf",
        },
      ],
    },
  ],
  family: [
    {
      id: "f1",
      chatId: "family",
      mine: false,
      author: "Мама",
      text: "",
      time: "Пт",
      attachments: [
        {
          id: "voice-1",
          kind: "voice",
          name: "voice-message",
          duration: "0:12",
        },
      ],
      reactions: [{ emoji: "❤️", count: 3 }],
    },
  ],
};

const state = {
  theme: "light",
  activeChatId: "team",
  chatSearch: "",
  messageSearch: "",
  searchOpen: false,
  draft: "",
  pendingAttachments: [],
  replyTo: null,
  pinnedOpen: true,
  sidebarOpen: true,
  dragging: false,
};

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
};

function icon(name, size = 20, className = "") {
  return `<svg class="svg-icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? ""}</svg>`;
}

function iconButton(action, title, name, extraClass = "", attrs = "") {
  return `<button class="icon-button ${extraClass}" type="button" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}" data-action="${action}" ${attrs}>${icon(name)}</button>`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[char];
  });
}

function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function isMobile() {
  return window.matchMedia("(max-width: 780px)").matches;
}

function activeChat() {
  return chats.find((chat) => chat.id === state.activeChatId) ?? chats[0];
}

function activeMessages() {
  return messagesByChat[state.activeChatId] ?? [];
}

function formatSize(size) {
  if (!size) return "";
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / 1024 / 1024).toFixed(1)} МБ`;
}

function attachmentLabel(attachments = []) {
  const images = attachments.filter((item) => item.kind === "image").length;
  const files = attachments.filter((item) => item.kind === "file").length;
  const voice = attachments.some((item) => item.kind === "voice");

  if (voice) return "Голосовое сообщение";
  if (images && files) return `Фото ${images} · файл ${files}`;
  if (images) return images === 1 ? "Фото" : `Фото ${images}`;
  if (files) return files === 1 ? "Файл" : `Файлы ${files}`;
  return "Вложение";
}

function avatar(chat, small = false) {
  return `
    <span class="avatar ${small ? "avatar--small" : ""}" style="--accent: ${chat.accent}">
      <img src="${chat.avatar}" alt="" />
      ${chat.online ? '<span class="avatar__status"></span>' : ""}
    </span>
  `;
}

function attachmentView(attachment) {
  if (attachment.kind === "image") {
    return `
      <figure class="attachment attachment--image">
        <img src="${escapeHtml(attachment.url)}" alt="${escapeHtml(attachment.name)}" />
        <figcaption>${escapeHtml(attachment.name)}</figcaption>
      </figure>
    `;
  }

  if (attachment.kind === "voice") {
    const bars = [14, 24, 18, 34, 22, 30, 16, 28, 36, 20, 26, 14, 32, 18, 24, 16];
    return `
      <div class="attachment attachment--voice">
        <span class="voice-button">${icon("volume", 18)}</span>
        <span class="voice-wave">
          ${bars.map((bar) => `<span style="height: ${bar}px"></span>`).join("")}
        </span>
        <span class="voice-duration">${escapeHtml(attachment.duration ?? "0:00")}</span>
      </div>
    `;
  }

  return `
    <div class="attachment attachment--file">
      <span class="file-icon">${icon("file", 22)}</span>
      <span class="file-copy">
        <strong>${escapeHtml(attachment.name)}</strong>
        <span>${escapeHtml(formatSize(attachment.size) || attachment.mime || "Файл")}</span>
      </span>
      <button class="icon-button icon-button--ghost" type="button" title="Скачать" aria-label="Скачать">
        ${icon("download", 17)}
      </button>
    </div>
  `;
}

function renderFrame() {
  root.innerHTML = `
    <main class="app-shell ${state.sidebarOpen ? "sidebar-open" : ""}" data-theme="${state.theme}" id="app-shell">
      <aside class="sidebar">
        <header class="sidebar__top">
          ${iconButton("menu", "Меню", "menu")}
          <h1>Telechat</h1>
          <button class="icon-button" type="button" title="Тема" aria-label="Тема" data-action="theme" id="theme-button"></button>
        </header>
        <label class="search-field">
          ${icon("search", 17)}
          <input id="chat-search" value="${escapeHtml(state.chatSearch)}" placeholder="Поиск" autocomplete="off" />
        </label>
        <nav class="chat-list" id="chat-list" aria-label="Диалоги"></nav>
      </aside>
      <section class="chat-panel">
        <header class="chat-header" id="chat-header"></header>
        <div id="pinned-slot"></div>
        <div class="message-date">Сегодня</div>
        <div class="messages" id="messages" aria-live="polite"></div>
        <form class="composer" id="composer"></form>
      </section>
    </main>
  `;

  renderThemeButton();
  renderChatList();
  renderHeader();
  renderPinned();
  renderMessages();
  renderComposer();
}

function renderThemeButton() {
  const button = document.getElementById("theme-button");
  if (!button) return;
  button.title = state.theme === "light" ? "Темная тема" : "Светлая тема";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = state.theme === "light" ? icon("moon") : icon("sun");
}

function updateShell() {
  const shell = document.getElementById("app-shell");
  if (!shell) return;
  shell.dataset.theme = state.theme;
  shell.classList.toggle("sidebar-open", state.sidebarOpen);
}

function renderChatList() {
  const list = document.getElementById("chat-list");
  if (!list) return;
  const query = state.chatSearch.trim().toLowerCase();
  const filtered = query
    ? chats.filter((chat) =>
        [chat.title, chat.subtitle, chat.lastMessage, ...chat.tags].some((value) =>
          value.toLowerCase().includes(query),
        ),
      )
    : chats;

  list.innerHTML =
    filtered
      .map(
        (chat) => `
          <button
            class="chat-row ${chat.id === state.activeChatId ? "chat-row--active" : ""}"
            type="button"
            data-action="select-chat"
            data-chat-id="${chat.id}"
            style="--accent: ${chat.accent}"
          >
            ${avatar(chat)}
            <span class="chat-row__main">
              <span class="chat-row__title">
                <strong>${escapeHtml(chat.title)}</strong>
                <span>${escapeHtml(chat.time)}</span>
              </span>
              <span class="chat-row__preview">
                ${chat.muted ? icon("bell", 13) : ""}
                ${chat.pinned ? icon("pin", 13) : ""}
                <span>${escapeHtml(chat.lastMessage)}</span>
              </span>
            </span>
            ${chat.unread ? `<span class="badge">${chat.unread}</span>` : ""}
          </button>
        `,
      )
      .join("") || '<div class="empty-state">Ничего не найдено</div>';
}

function renderHeader() {
  const header = document.getElementById("chat-header");
  const chat = activeChat();
  if (!header) return;

  header.innerHTML = `
    ${iconButton("open-sidebar", "Назад", "chevronLeft", "chat-header__back")}
    ${avatar(chat, true)}
    <div class="chat-header__identity">
      <strong>${escapeHtml(chat.title)}</strong>
      <span>${escapeHtml(chat.subtitle)}</span>
    </div>
    ${
      state.searchOpen
        ? `
          <label class="search-field search-field--header">
            ${icon("search", 16)}
            <input id="message-search" value="${escapeHtml(state.messageSearch)}" placeholder="Поиск" autocomplete="off" />
            ${iconButton("close-message-search", "Закрыть", "x", "icon-button--inline")}
          </label>
        `
        : ""
    }
    <div class="chat-header__actions">
      ${iconButton("open-message-search", "Поиск", "search")}
      ${iconButton("call", "Звонок", "phone")}
      ${iconButton("video", "Видео", "video")}
      ${iconButton("toggle-pinned", "Закреп", "pin", state.pinnedOpen ? "icon-button--active" : "")}
      ${iconButton("more", "Еще", "more")}
    </div>
  `;

  if (state.searchOpen) {
    const input = document.getElementById("message-search");
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }
}

function renderPinned() {
  const slot = document.getElementById("pinned-slot");
  const chat = activeChat();
  if (!slot) return;
  if (!state.pinnedOpen || !chat.pinnedText) {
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

function visibleMessages() {
  const query = state.searchOpen ? state.messageSearch.trim().toLowerCase() : "";
  if (!query) return activeMessages();
  return activeMessages().filter((message) => {
    const attachmentText = message.attachments?.map((item) => item.name).join(" ") ?? "";
    return [message.text, message.author, attachmentText, message.replyTo?.text ?? ""].some((value) =>
      value.toLowerCase().includes(query),
    );
  });
}

function messageCard(message) {
  const attachments = message.attachments ?? [];
  const replyText = message.text || attachmentLabel(attachments);
  return `
    <article class="message ${message.mine ? "message--mine" : "message--theirs"}">
      <div class="bubble">
        ${!message.mine && activeChat().id === "team" ? `<strong class="message-author">${escapeHtml(message.author)}</strong>` : ""}
        ${
          message.replyTo
            ? `
              <div class="reply-ref">
                <strong>${escapeHtml(message.replyTo.author)}</strong>
                <span>${escapeHtml(message.replyTo.text)}</span>
              </div>
            `
            : ""
        }
        ${attachments.map(attachmentView).join("")}
        ${message.text ? `<p>${escapeHtml(message.text)}</p>` : ""}
        <footer class="message-meta">
          ${message.edited ? "<span>изм.</span>" : ""}
          <time>${escapeHtml(message.time)}</time>
          ${message.mine ? icon("checkCheck", 15, message.status === "read" ? "read" : "") : ""}
        </footer>
        <div class="message-tools" aria-label="Действия">
          <button
            class="icon-button icon-button--mini"
            type="button"
            title="Ответить"
            aria-label="Ответить"
            data-action="reply"
            data-message-id="${message.id}"
            data-reply-text="${escapeHtml(replyText)}"
            data-reply-author="${escapeHtml(message.author)}"
          >
            ${icon("reply", 14)}
          </button>
          ${quickReactions
            .map(
              (emoji) => `
                <button class="reaction-pick" type="button" title="${emoji}" data-action="toggle-reaction" data-message-id="${message.id}" data-emoji="${emoji}">
                  ${emoji}
                </button>
              `,
            )
            .join("")}
        </div>
      </div>
      ${
        message.reactions?.length
          ? `
            <div class="reaction-row">
              ${message.reactions
                .map(
                  (reaction) => `
                    <button
                      class="reaction-chip ${reaction.active ? "reaction-chip--active" : ""}"
                      type="button"
                      data-action="toggle-reaction"
                      data-message-id="${message.id}"
                      data-emoji="${reaction.emoji}"
                    >
                      <span>${reaction.emoji}</span>
                      <span>${reaction.count}</span>
                    </button>
                  `,
                )
                .join("")}
            </div>
          `
          : ""
      }
    </article>
  `;
}

function renderMessages() {
  const panel = document.getElementById("messages");
  if (!panel) return;
  const messages = visibleMessages();
  panel.innerHTML = `
    ${
      messages.length
        ? messages.map(messageCard).join("")
        : `<div class="empty-state">${state.searchOpen && state.messageSearch.trim() ? "Ничего не найдено" : "Пока нет сообщений"}</div>`
    }
    <div id="messages-end"></div>
  `;
  document.getElementById("messages-end")?.scrollIntoView({ block: "end" });
}

function renderComposer() {
  const composer = document.getElementById("composer");
  if (!composer) return;
  composer.className = `composer ${state.dragging ? "composer--dragging" : ""}`;
  composer.innerHTML = `
    ${
      state.replyTo
        ? `
          <div class="composer__reply">
            ${icon("reply", 15)}
            <span>
              <strong>${escapeHtml(state.replyTo.author)}</strong>
              ${escapeHtml(state.replyTo.text)}
            </span>
            ${iconButton("clear-reply", "Закрыть", "x", "icon-button--inline")}
          </div>
        `
        : ""
    }
    ${
      state.pendingAttachments.length
        ? `
          <div class="pending-list">
            ${state.pendingAttachments
              .map(
                (attachment) => `
                  <span class="pending-item">
                    ${attachment.kind === "image" ? icon("image", 16) : icon("file", 16)}
                    <span>${escapeHtml(attachment.name)}</span>
                    <button class="icon-button icon-button--inline" type="button" data-action="remove-pending" data-attachment-id="${attachment.id}" title="Убрать" aria-label="Убрать">
                      ${icon("x", 14)}
                    </button>
                  </span>
                `,
              )
              .join("")}
          </div>
        `
        : ""
    }
    <div class="composer__row">
      <input id="file-input" type="file" multiple hidden />
      <input id="image-input" type="file" multiple hidden accept="image/*" />
      ${iconButton("attach-file", "Файл", "paperclip")}
      ${iconButton("attach-image", "Картинка", "imagePlus")}
      <label class="composer__input">
        ${icon("smile", 20)}
        <textarea id="composer-text" rows="1" placeholder="Сообщение">${escapeHtml(state.draft)}</textarea>
      </label>
      <button class="send-button" id="primary-send" type="button" title="Голосовое" aria-label="Голосовое" data-action="send-voice">
        ${icon("mic", 20)}
      </button>
      <button class="icon-button composer__heart" type="button" title="Лайк" aria-label="Лайк" data-action="quick-heart">
        ${icon("heart", 20)}
      </button>
    </div>
  `;
  const textarea = document.getElementById("composer-text");
  autoResizeTextarea(textarea);
  updateSendButton();
}

function updateSendButton() {
  const button = document.getElementById("primary-send");
  if (!button) return;
  const canSend = Boolean(state.draft.trim() || state.pendingAttachments.length);
  button.type = canSend ? "submit" : "button";
  button.title = canSend ? "Отправить" : "Голосовое";
  button.setAttribute("aria-label", button.title);
  if (canSend) {
    button.removeAttribute("data-action");
  } else {
    button.dataset.action = "send-voice";
  }
  button.innerHTML = canSend ? icon("send", 20) : icon("mic", 20);
}

function autoResizeTextarea(textarea) {
  if (!textarea) return;
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 116)}px`;
}

function addFiles(files) {
  if (!files.length) return;
  state.pendingAttachments.push(
    ...files.map((file) => ({
      id: makeId(),
      kind: file.type.startsWith("image/") ? "image" : "file",
      name: file.name,
      size: file.size,
      mime: file.type,
      url: URL.createObjectURL(file),
    })),
  );
  renderComposer();
}

function removePendingAttachment(id) {
  const removed = state.pendingAttachments.find((item) => item.id === id);
  if (removed?.url?.startsWith("blob:")) URL.revokeObjectURL(removed.url);
  state.pendingAttachments = state.pendingAttachments.filter((item) => item.id !== id);
  renderComposer();
}

function updateChatPreview(chatId, preview) {
  chats = chats.map((chat) =>
    chat.id === chatId
      ? {
          ...chat,
          lastMessage: preview,
          time: "сейчас",
          unread: 0,
        }
      : chat,
  );
  renderChatList();
}

function sendMessage() {
  const text = state.draft.trim();
  if (!text && !state.pendingAttachments.length) return;

  const attachments = state.pendingAttachments.map((attachment) => ({ ...attachment }));
  const message = {
    id: makeId(),
    chatId: state.activeChatId,
    mine: true,
    author: "Вы",
    text,
    time: "сейчас",
    status: "sent",
    attachments: attachments.length ? attachments : undefined,
    replyTo: state.replyTo ?? undefined,
  };
  const chatId = state.activeChatId;
  messagesByChat[chatId] = [...(messagesByChat[chatId] ?? []), message];

  state.draft = "";
  state.pendingAttachments = [];
  state.replyTo = null;
  updateChatPreview(chatId, text || attachmentLabel(attachments));
  renderMessages();
  renderComposer();

  window.setTimeout(() => {
    messagesByChat[chatId] = (messagesByChat[chatId] ?? []).map((item) =>
      item.id === message.id ? { ...item, status: "read" } : item,
    );
    if (state.activeChatId === chatId) renderMessages();
  }, 900);
}

function sendVoice() {
  if (state.draft.trim() || state.pendingAttachments.length) {
    sendMessage();
    return;
  }
  const chatId = state.activeChatId;
  const message = {
    id: makeId(),
    chatId,
    mine: true,
    author: "Вы",
    text: "",
    time: "сейчас",
    status: "sent",
    replyTo: state.replyTo ?? undefined,
    attachments: [
      {
        id: makeId(),
        kind: "voice",
        name: "voice-message",
        duration: "0:09",
      },
    ],
  };
  messagesByChat[chatId] = [...(messagesByChat[chatId] ?? []), message];
  state.replyTo = null;
  updateChatPreview(chatId, "Голосовое сообщение");
  renderMessages();
  renderComposer();
}

function toggleReaction(messageId, emoji) {
  messagesByChat[state.activeChatId] = activeMessages().map((message) => {
    if (message.id !== messageId) return message;
    const reactions = message.reactions ?? [];
    const existing = reactions.find((reaction) => reaction.emoji === emoji);
    if (!existing) {
      return { ...message, reactions: [...reactions, { emoji, count: 1, active: true }] };
    }
    return {
      ...message,
      reactions: reactions
        .map((reaction) =>
          reaction.emoji === emoji
            ? {
                ...reaction,
                count: reaction.active ? Math.max(0, reaction.count - 1) : reaction.count + 1,
                active: !reaction.active,
              }
            : reaction,
        )
        .filter((reaction) => reaction.count > 0),
    };
  });
  renderMessages();
}

function selectChat(chatId) {
  state.activeChatId = chatId;
  state.messageSearch = "";
  state.searchOpen = false;
  state.replyTo = null;
  chats = chats.map((chat) => (chat.id === chatId ? { ...chat, unread: 0 } : chat));
  if (isMobile()) state.sidebarOpen = false;
  updateShell();
  renderChatList();
  renderHeader();
  renderPinned();
  renderMessages();
  renderComposer();
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "theme") {
    state.theme = state.theme === "light" ? "dark" : "light";
    updateShell();
    renderThemeButton();
  }
  if (action === "select-chat") selectChat(button.dataset.chatId);
  if (action === "open-sidebar") {
    state.sidebarOpen = true;
    updateShell();
  }
  if (action === "open-message-search") {
    state.searchOpen = true;
    renderHeader();
    renderMessages();
  }
  if (action === "close-message-search") {
    state.searchOpen = false;
    state.messageSearch = "";
    renderHeader();
    renderMessages();
  }
  if (action === "toggle-pinned") {
    state.pinnedOpen = !state.pinnedOpen;
    renderHeader();
    renderPinned();
  }
  if (action === "close-pinned") {
    state.pinnedOpen = false;
    renderHeader();
    renderPinned();
  }
  if (action === "attach-file") document.getElementById("file-input")?.click();
  if (action === "attach-image") document.getElementById("image-input")?.click();
  if (action === "remove-pending") removePendingAttachment(button.dataset.attachmentId);
  if (action === "clear-reply") {
    state.replyTo = null;
    renderComposer();
  }
  if (action === "reply") {
    state.replyTo = {
      author: button.dataset.replyAuthor ?? "Сообщение",
      text: button.dataset.replyText ?? "",
    };
    renderComposer();
    document.getElementById("composer-text")?.focus();
  }
  if (action === "toggle-reaction") toggleReaction(button.dataset.messageId, button.dataset.emoji);
  if (action === "send-voice") sendVoice();
  if (action === "quick-heart") {
    state.draft = "❤️";
    const textarea = document.getElementById("composer-text");
    if (textarea) {
      textarea.value = state.draft;
      textarea.focus();
      autoResizeTextarea(textarea);
    }
    updateSendButton();
  }
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  if (target.id === "chat-search") {
    state.chatSearch = target.value;
    renderChatList();
  }
  if (target.id === "message-search") {
    state.messageSearch = target.value;
    renderMessages();
  }
  if (target.id === "composer-text") {
    state.draft = target.value;
    autoResizeTextarea(target);
    updateSendButton();
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (target.id === "file-input" || target.id === "image-input") {
    addFiles(Array.from(target.files ?? []));
    target.value = "";
  }
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLTextAreaElement)) return;
  if (target.id === "composer-text" && event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

document.addEventListener("submit", (event) => {
  if (!(event.target instanceof HTMLFormElement)) return;
  if (event.target.id === "composer") {
    event.preventDefault();
    sendMessage();
  }
});

document.addEventListener("dragover", (event) => {
  if (!event.dataTransfer?.types.includes("Files")) return;
  event.preventDefault();
  if (!state.dragging) {
    state.dragging = true;
    renderComposer();
  }
});

document.addEventListener("dragleave", (event) => {
  if (event.clientX > 0 && event.clientY > 0) return;
  state.dragging = false;
  renderComposer();
});

document.addEventListener("drop", (event) => {
  if (!event.dataTransfer?.files.length) return;
  event.preventDefault();
  state.dragging = false;
  addFiles(Array.from(event.dataTransfer.files));
});

renderFrame();

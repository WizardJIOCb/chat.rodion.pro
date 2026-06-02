import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { PostgresStore } from "./postgres-store.mjs";

const store = new PostgresStore();
const sessionCookieName = "telechat_session";
const maxBodyBytes = 12 * 1024 * 1024;
const allowedReactions = new Set(["👍", "❤️", "🔥"]);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
};

if (process.argv.includes("--check")) {
  console.log("Server check OK");
  process.exit(0);
}

function hashPassword(password) {
  const iterations = 120000;
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, iterations, 32, "sha256").toString("hex");
  return `pbkdf2$${iterations}$${salt}$${hash}`;
}

function verifyPassword(password, encoded) {
  const [scheme, iterations, salt, hash] = String(encoded).split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const actual = pbkdf2Sync(password, salt, Number(iterations), 32, "sha256");
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => {
        const index = item.indexOf("=");
        if (index === -1) return [item, ""];
        return [item.slice(0, index), decodeURIComponent(item.slice(index + 1))];
      }),
  );
}

function requestUsesHttps(request) {
  const forced = process.env.SESSION_COOKIE_SECURE;
  if (forced === "1" || forced === "true") return true;
  if (forced === "0" || forced === "false") return false;

  const forwardedProto = String(request.headers["x-forwarded-proto"] || "")
    .split(",")
    .map((part) => part.trim().toLowerCase());
  return request.socket.encrypted || forwardedProto.includes("https");
}

function sessionCookieOptions(request, maxAge) {
  return [
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    requestUsesHttps(request) ? "Secure" : "",
    `Max-Age=${maxAge}`,
  ]
    .filter(Boolean)
    .join("; ");
}

function makeSessionCookie(request, token) {
  return `${sessionCookieName}=${encodeURIComponent(token)}; ${sessionCookieOptions(request, 60 * 60 * 24 * 14)}`;
}

function clearSessionCookie(request) {
  return `${sessionCookieName}=; ${sessionCookieOptions(request, 0)}`;
}

function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

async function readJson(request) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBodyBytes) {
      throw Object.assign(new Error("Слишком большой запрос"), { status: 413 });
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function normalizeUsername(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function validateUsername(username) {
  const isShortLogin = /^[a-z0-9_]{3,24}$/.test(username);
  const isEmail = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(username)
    && username.length <= 120;
  return isShortLogin || isEmail;
}

function normalizeDisplayName(value) {
  return String(value ?? "").trim().slice(0, 60);
}

function avatarFor(username) {
  const avatars = [
    "./assets/avatar-alina.png",
    "./assets/avatar-nikita.png",
    "./assets/avatar-family.png",
    "./assets/avatar-design.png",
  ];
  const index = [...username].reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatars.length;
  return avatars[index];
}

function normalizeAttachments(input) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 8)
    .map((item) => {
      const kind = item?.kind === "image" ? "image" : "file";
      const url = String(item?.url ?? "").slice(0, 3_500_000);
      return {
        id: String(item?.id ?? randomBytes(8).toString("hex")),
        kind,
        name: String(item?.name ?? "attachment").slice(0, 160),
        size: Number.isFinite(Number(item?.size)) ? Number(item.size) : 0,
        mime: String(item?.mime ?? "").slice(0, 120),
        url,
      };
    })
    .filter((item) => item.name || item.url);
}

function tokenFromRequest(request) {
  const cookies = parseCookies(request.headers.cookie);
  const bearer = request.headers.authorization?.startsWith("Bearer ")
    ? request.headers.authorization.slice(7)
    : "";
  return cookies[sessionCookieName] || bearer || "";
}

function requireUser(request, response) {
  const token = tokenFromRequest(request);
  if (!token) {
    sendError(response, 401, "Нужна авторизация");
    return null;
  }
  const user = store.getUserByToken(token);
  if (!user) {
    sendError(response, 401, "Сессия истекла");
    return null;
  }
  return user;
}

async function routeApi(request, response, url) {
  if (request.method === "POST" && url.pathname === "/api/auth/register") {
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const displayName = normalizeDisplayName(body.displayName) || username;
    const password = String(body.password ?? "");

    if (!validateUsername(username)) {
      sendError(response, 400, "Введите email или логин 3-24 символа: латиница, цифры, _");
      return;
    }
    if (password.length < 6) {
      sendError(response, 400, "Пароль должен быть не короче 6 символов");
      return;
    }

    try {
      const user = store.createUser({
        username,
        displayName,
        passwordHash: hashPassword(password),
        avatar: avatarFor(username),
      });
      const token = randomBytes(32).toString("hex");
      store.createSession({ token, userId: user.id });
      sendJson(response, 201, { user }, { "Set-Cookie": makeSessionCookie(request, token) });
    } catch (error) {
      if (String(error.message).includes("duplicate key")) {
        sendError(response, 409, "Логин уже занят");
        return;
      }
      throw error;
    }
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const password = String(body.password ?? "");
    const user = store.getUserByUsername(username);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      sendError(response, 401, "Неверный логин или пароль");
      return;
    }

    const token = randomBytes(32).toString("hex");
    store.createSession({ token, userId: user.id });
    delete user.passwordHash;
    sendJson(response, 200, { user }, { "Set-Cookie": makeSessionCookie(request, token) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    const token = tokenFromRequest(request);
    if (token) store.deleteSession(token);
    sendJson(response, 200, { ok: true }, { "Set-Cookie": clearSessionCookie(request) });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/me") {
    const token = tokenFromRequest(request);
    if (!token) {
      sendJson(response, 200, { user: null });
      return;
    }
    const user = store.getUserByToken(token);
    if (!user) {
      sendJson(response, 200, { user: null }, { "Set-Cookie": clearSessionCookie(request) });
      return;
    }
    sendJson(response, 200, { user });
    return;
  }

  const user = requireUser(request, response);
  if (!user) return;

  if (request.method === "GET" && url.pathname === "/api/users/search") {
    const query = String(url.searchParams.get("q") ?? "").trim().slice(0, 60);
    sendJson(response, 200, { users: store.searchUsers({ userId: user.id, query }) });
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/chats") {
    sendJson(response, 200, { chats: store.listChats(user.id) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/chats/direct") {
    const body = await readJson(request);
    const otherId = String(body.userId ?? "");
    if (!otherId || otherId === user.id || !store.getPublicUser(otherId)) {
      sendError(response, 400, "Пользователь не найден");
      return;
    }
    const chat = store.ensureDirectChat({ userId: user.id, otherId });
    sendJson(response, 201, { chat });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/groups") {
    const body = await readJson(request);
    const title = String(body.title ?? "").trim().slice(0, 80);
    const memberIds = Array.isArray(body.memberIds)
      ? [...new Set(body.memberIds.map(String))].filter(
          (id) => /^\d+$/.test(id) && id !== user.id && store.getPublicUser(id),
        )
      : [];
    if (title.length < 2) {
      sendError(response, 400, "Название группы слишком короткое");
      return;
    }
    const chat = store.createGroup({ userId: user.id, title, memberIds });
    sendJson(response, 201, { chat });
    return;
  }

  const reactionMatch = url.pathname.match(/^\/api\/messages\/(\d+)\/reactions$/);
  if (reactionMatch && request.method === "POST") {
    const body = await readJson(request);
    const emoji = String(body.emoji ?? "");
    if (!allowedReactions.has(emoji)) {
      sendError(response, 400, "Реакция не поддерживается");
      return;
    }
    const result = store.toggleReaction({
      userId: user.id,
      messageId: reactionMatch[1],
      emoji,
    });
    if (!result) {
      sendError(response, 404, "Сообщение не найдено");
      return;
    }
    sendJson(response, 200, result);
    return;
  }

  const messagesMatch = url.pathname.match(/^\/api\/chats\/(\d+)\/messages$/);
  if (messagesMatch && request.method === "GET") {
    const chatId = messagesMatch[1];
    if (!store.userIsMember({ userId: user.id, chatId })) {
      sendError(response, 404, "Чат не найден");
      return;
    }
    sendJson(response, 200, { messages: store.listMessages({ userId: user.id, chatId }) });
    return;
  }

  if (messagesMatch && request.method === "POST") {
    const chatId = messagesMatch[1];
    const body = await readJson(request);
    const text = String(body.text ?? "").trim().slice(0, 4000);
    const attachments = normalizeAttachments(body.attachments);
    const replyTo = body.replyTo && /^\d+$/.test(String(body.replyTo)) ? String(body.replyTo) : null;
    if (!text && !attachments.length) {
      sendError(response, 400, "Пустое сообщение");
      return;
    }
    const message = store.createMessage({ userId: user.id, chatId, text, attachments, replyTo });
    if (!message) {
      sendError(response, 404, "Чат не найден");
      return;
    }
    sendJson(response, 201, { message });
    return;
  }

  sendError(response, 404, "API route not found");
}

function serveStatic(request, response, url) {
  const distRoot = join(process.cwd(), "dist");
  if (!existsSync(distRoot)) {
    sendError(response, 500, "Сначала выполните npm run build");
    return;
  }

  const cleanPath = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(distRoot, cleanPath === "/" ? "index.html" : cleanPath);

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(distRoot, "index.html");
  }

  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath)] ?? "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "127.0.0.1"}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      await routeApi(request, response, url);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      sendError(response, 405, "Method not allowed");
      return;
    }
    serveStatic(request, response, url);
  } catch (error) {
    const status = error.status || 500;
    sendError(response, status, status === 500 ? "Ошибка сервера" : error.message);
    if (status === 500) console.error(error);
  }
});

if (process.env.CHAT_SKIP_MIGRATE !== "1") {
  store.migrate();
}

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 5173);

server.on("error", (error) => {
  console.error(error);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Telechat running at http://${host}:${port}/`);
});

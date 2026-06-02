import { spawn, spawnSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://chat:chat@127.0.0.1:55434/chat";
const port = Number(process.env.PORT ?? 5600 + Math.floor(Math.random() * 400));
const baseUrl = `http://127.0.0.1:${port}`;

function fail(message) {
  throw new Error(message);
}

function checkDatabase() {
  const psql = spawnSync("psql", ["-X", "-q", "-t", "-A", "-d", databaseUrl, "-c", "select 1;"], {
    encoding: "utf8",
  });
  if (psql.status !== 0) {
    const detail = psql.stderr.trim() || psql.stdout.trim() || "psql failed";
    fail(`Postgres is not reachable at ${databaseUrl}. Start it with npm run db:up. ${detail}`);
  }
}

function cookieFrom(response) {
  const cookie = response.headers.get("set-cookie");
  return cookie ? cookie.split(";")[0] : "";
}

function assertHttpCookieUsable(response, label) {
  const cookie = response.headers.get("set-cookie") || "";
  if (!cookie) fail(`${label} did not return a Set-Cookie header`);
  if (/;\s*Secure\b/i.test(cookie)) {
    fail(`${label} returned a Secure session cookie on plain HTTP`);
  }
}

async function request(path, { method = "GET", cookie = "", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    fail(`${method} ${path} failed with ${response.status}: ${data.error || text}`);
  }
  return { response, data };
}

async function waitForServer(server) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) fail(`Server exited before smoke test started with code ${server.exitCode}`);
    try {
      await fetch(`${baseUrl}/api/me`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  fail(`Server did not start at ${baseUrl}`);
}

async function main() {
  checkDatabase();

  const server = spawn(process.execPath, ["server/server.mjs"], {
    env: { ...process.env, DATABASE_URL: databaseUrl, HOST: "127.0.0.1", PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let serverLog = "";
  server.stdout.on("data", (chunk) => {
    serverLog += chunk;
  });
  server.stderr.on("data", (chunk) => {
    serverLog += chunk;
  });

  try {
    await waitForServer(server);
    const anonymousMe = await request("/api/me");
    if (anonymousMe.data.user !== null) fail("Anonymous /api/me should return user: null");

    const suffix = Date.now().toString(36).slice(-8);
    const alice = await request("/api/auth/register", {
      method: "POST",
      body: { username: `api_${suffix}_a`, displayName: "API Alice", password: "secret1" },
    });
    const aliceCookie = cookieFrom(alice.response);
    const bob = await request("/api/auth/register", {
      method: "POST",
      body: { username: `api_${suffix}_b`, displayName: "API Bob", password: "secret1" },
    });
    const bobCookie = cookieFrom(bob.response);

    assertHttpCookieUsable(alice.response, "Alice registration");
    assertHttpCookieUsable(bob.response, "Bob registration");
    if (!aliceCookie || !bobCookie) fail("Auth did not return session cookies");

    const login = await request("/api/auth/login", {
      method: "POST",
      body: { username: `api_${suffix}_a`, password: "secret1" },
    });
    assertHttpCookieUsable(login.response, "Alice login");

    const emailLogin = `api-${suffix}@example.com`;
    const emailUser = await request("/api/auth/register", {
      method: "POST",
      body: { username: emailLogin, displayName: "API Email", password: "secret1" },
    });
    assertHttpCookieUsable(emailUser.response, "Email registration");

    const emailLoginResponse = await request("/api/auth/login", {
      method: "POST",
      body: { username: emailLogin, password: "secret1" },
    });
    assertHttpCookieUsable(emailLoginResponse.response, "Email login");

    const search = await request(`/api/users/search?q=${suffix}_b`, { cookie: aliceCookie });
    const bobUser = search.data.users.find((user) => user.id === bob.data.user.id);
    if (!bobUser) fail("User search did not find Bob");

    const direct = await request("/api/chats/direct", {
      method: "POST",
      cookie: aliceCookie,
      body: { userId: bobUser.id },
    });
    const chatId = direct.data.chat.id;

    const first = await request(`/api/chats/${chatId}/messages`, {
      method: "POST",
      cookie: aliceCookie,
      body: {
        text: "Smoke hello",
        attachments: [
          {
            id: "sample",
            kind: "file",
            name: "smoke.txt",
            size: 12,
            mime: "text/plain",
            url: "data:text/plain;base64,c21va2U=",
          },
        ],
      },
    });

    const second = await request(`/api/chats/${chatId}/messages`, {
      method: "POST",
      cookie: bobCookie,
      body: { text: "Smoke reply", replyTo: first.data.message.id },
    });

    await request(`/api/messages/${first.data.message.id}/reactions`, {
      method: "POST",
      cookie: bobCookie,
      body: { emoji: "👍" },
    });

    const messages = await request(`/api/chats/${chatId}/messages`, { cookie: aliceCookie });
    const firstLoaded = messages.data.messages.find((message) => message.id === first.data.message.id);
    const secondLoaded = messages.data.messages.find((message) => message.id === second.data.message.id);
    if (!firstLoaded?.attachments?.length) fail("Attachment was not persisted");
    if (!firstLoaded?.reactions?.some((reaction) => reaction.emoji === "👍" && reaction.count === 1)) {
      fail("Reaction was not persisted");
    }
    if (secondLoaded?.replyTo?.id !== first.data.message.id) fail("Reply reference was not persisted");

    const group = await request("/api/groups", {
      method: "POST",
      cookie: aliceCookie,
      body: { title: `Smoke ${suffix}`, memberIds: [bobUser.id] },
    });
    if (!group.data.chat.id) fail("Group was not created");

    console.log("API smoke OK: auth, search, direct chat, messages, attachments, replies, reactions, group.");
  } finally {
    if (server.exitCode === null) {
      server.kill("SIGTERM");
      await new Promise((resolve) => server.once("exit", resolve));
    }
    if (process.env.DEBUG_API_SMOKE === "1" && serverLog.trim()) {
      console.error(serverLog.trim());
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

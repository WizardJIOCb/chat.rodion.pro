import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const defaultUrl = "postgres://chat:chat@127.0.0.1:55432/chat";

export class PostgresStore {
  constructor(url = process.env.DATABASE_URL ?? defaultUrl) {
    this.url = url;
  }

  migrate() {
    this.run(readFileSync(join(process.cwd(), "db", "init.sql"), "utf8"));
  }

  run(sql, vars = {}) {
    const args = ["-X", "-q", "-t", "-A", "-d", this.url, "-v", "ON_ERROR_STOP=1"];
    for (const [key, value] of Object.entries(vars)) {
      args.push("-v", `${key}=${value ?? ""}`);
    }
    args.push("-c", sql);

    const result = spawnSync("psql", args, {
      encoding: "utf8",
      maxBuffer: 1024 * 1024 * 16,
    });

    if (result.status !== 0) {
      const message = result.stderr.trim() || result.stdout.trim() || "psql failed";
      throw new Error(message);
    }
    return result.stdout.trim();
  }

  json(sql, vars = {}) {
    const output = this.run(sql, vars);
    if (!output) return null;
    const line = output.split("\n").filter(Boolean).at(-1);
    return line ? JSON.parse(line) : null;
  }

  createUser({ username, displayName, passwordHash, avatar }) {
    return this.json(
      `
      with created as (
        insert into users (username, display_name, password_hash, avatar)
        values (lower(:'username'), :'displayName', :'passwordHash', :'avatar')
        returning id, username, display_name, avatar
      )
      select json_build_object(
        'id', id::text,
        'username', username,
        'displayName', display_name,
        'avatar', avatar
      )
      from created;
      `,
      { username, displayName, passwordHash, avatar },
    );
  }

  getUserByUsername(username) {
    return this.json(
      `
      select coalesce((
        select json_build_object(
          'id', id::text,
          'username', username,
          'displayName', display_name,
          'passwordHash', password_hash,
          'avatar', avatar
        )
        from users
        where username = lower(:'username')
      ), 'null'::json);
      `,
      { username },
    );
  }

  getPublicUser(userId) {
    return this.json(
      `
      select coalesce((
        select json_build_object(
          'id', id::text,
          'username', username,
          'displayName', display_name,
          'avatar', avatar
        )
        from users
        where id = :'userId'::bigint
      ), 'null'::json);
      `,
      { userId },
    );
  }

  createSession({ token, userId, days = 14 }) {
    this.run(
      `
      insert into sessions (token, user_id, expires_at)
      values (:'token', :'userId'::bigint, now() + (:'days'::int * interval '1 day'));
      `,
      { token, userId, days },
    );
  }

  deleteSession(token) {
    this.run("delete from sessions where token = :'token';", { token });
  }

  getUserByToken(token) {
    return this.json(
      `
      select coalesce((
        select json_build_object(
          'id', u.id::text,
          'username', u.username,
          'displayName', u.display_name,
          'avatar', u.avatar
        )
        from sessions s
        join users u on u.id = s.user_id
        where s.token = :'token'
          and s.expires_at > now()
      ), 'null'::json);
      `,
      { token },
    );
  }

  searchUsers({ userId, query }) {
    return this.json(
      `
      select coalesce(json_agg(item order by item->>'displayName'), '[]'::json)
      from (
        select json_build_object(
          'id', id::text,
          'username', username,
          'displayName', display_name,
          'avatar', avatar
        ) as item
        from users
        where id <> :'userId'::bigint
          and (
            username ilike '%' || :'query' || '%'
            or display_name ilike '%' || :'query' || '%'
          )
        order by display_name
        limit 20
      ) users_found;
      `,
      { userId, query },
    );
  }

  listChats(userId) {
    return this.json(
      `
      select coalesce(json_agg(item order by updated_at desc), '[]'::json)
      from (
        select
          coalesce(lm.created_at, c.created_at) as updated_at,
          json_build_object(
            'id', c.id::text,
            'type', c.type,
            'title', case
              when c.type = 'group' then c.title
              else coalesce(other_user.display_name, 'Избранное')
            end,
            'subtitle', case
              when c.type = 'group' then (
                select count(*)::text || ' участников'
                from chat_members cm_count
                where cm_count.chat_id = c.id
              )
              else coalesce('@' || other_user.username, 'личный чат')
            end,
            'avatar', case
              when c.type = 'group' then './assets/avatar-design.png'
              else coalesce(other_user.avatar, './assets/avatar-alina.png')
            end,
            'time', coalesce(to_char(lm.created_at, 'HH24:MI'), to_char(c.created_at, 'HH24:MI')),
            'lastMessage', case
              when lm.id is null then 'Новый чат'
              when lm.text <> '' then lm.text
              when jsonb_array_length(lm.attachments) > 0 then 'Вложение'
              else 'Сообщение'
            end,
            'memberCount', (
              select count(*)
              from chat_members cm_count
              where cm_count.chat_id = c.id
            )
          ) as item
        from chats c
        join chat_members cm on cm.chat_id = c.id and cm.user_id = :'userId'::bigint
        left join lateral (
          select u.id, u.username, u.display_name, u.avatar
          from chat_members cm_other
          join users u on u.id = cm_other.user_id
          where cm_other.chat_id = c.id
            and cm_other.user_id <> :'userId'::bigint
          order by u.display_name
          limit 1
        ) other_user on true
        left join lateral (
          select id, text, attachments, created_at
          from messages
          where chat_id = c.id
          order by created_at desc, id desc
          limit 1
        ) lm on true
      ) chat_rows;
      `,
      { userId },
    );
  }

  ensureDirectChat({ userId, otherId }) {
    const low = Math.min(Number(userId), Number(otherId));
    const high = Math.max(Number(userId), Number(otherId));
    const existing = this.json(
      `
      select coalesce((
        select json_build_object('id', chat_id::text)
        from direct_pairs
        where user_low = :'low'::bigint and user_high = :'high'::bigint
      ), 'null'::json);
      `,
      { low, high },
    );
    if (existing) return existing;

    return this.json(
      `
      with created as (
        insert into chats (type, created_by)
        values ('direct', :'userId'::bigint)
        returning id
      ),
      inserted_members as (
        insert into chat_members (chat_id, user_id, role)
        select id, :'userId'::bigint, 'member' from created
        union all
        select id, :'otherId'::bigint, 'member' from created
        on conflict do nothing
      ),
      inserted_pair as (
        insert into direct_pairs (chat_id, user_low, user_high)
        select id, :'low'::bigint, :'high'::bigint from created
        on conflict do nothing
      )
      select json_build_object('id', id::text)
      from created;
      `,
      { userId, otherId, low, high },
    );
  }

  createGroup({ userId, title, memberIds }) {
    const chat = this.json(
      `
      with created as (
        insert into chats (type, title, created_by)
        values ('group', :'title', :'userId'::bigint)
        returning id
      )
      select json_build_object('id', id::text)
      from created;
      `,
      { userId, title },
    );

    const uniqueMemberIds = [...new Set([String(userId), ...memberIds.map(String)])];
    for (const memberId of uniqueMemberIds) {
      this.run(
        `
        insert into chat_members (chat_id, user_id, role)
        values (:'chatId'::bigint, :'memberId'::bigint, case when :'memberId' = :'userId' then 'owner' else 'member' end)
        on conflict do nothing;
        `,
        { chatId: chat.id, memberId, userId },
      );
    }
    return chat;
  }

  userIsMember({ userId, chatId }) {
    return Boolean(
      this.json(
        `
        select coalesce((
          select true
          from chat_members
          where user_id = :'userId'::bigint and chat_id = :'chatId'::bigint
        ), false)::json;
        `,
        { userId, chatId },
      ),
    );
  }

  listMessages({ userId, chatId }) {
    return this.json(
      `
      select coalesce(json_agg(item order by created_at, id), '[]'::json)
      from (
        select
          m.id,
          m.created_at,
          json_build_object(
            'id', m.id::text,
            'chatId', m.chat_id::text,
            'mine', m.sender_id = :'userId'::bigint,
            'senderId', m.sender_id::text,
            'author', u.display_name,
            'text', m.text,
            'time', to_char(m.created_at, 'HH24:MI'),
            'createdAt', m.created_at,
            'status', 'read',
            'attachments', m.attachments
          ) as item
        from messages m
        join users u on u.id = m.sender_id
        where m.chat_id = :'chatId'::bigint
          and exists (
            select 1
            from chat_members cm
            where cm.chat_id = m.chat_id and cm.user_id = :'userId'::bigint
          )
        order by m.created_at, m.id
      ) message_rows;
      `,
      { userId, chatId },
    );
  }

  createMessage({ userId, chatId, text, attachments }) {
    return this.json(
      `
      with created as (
        insert into messages (chat_id, sender_id, text, attachments)
        select :'chatId'::bigint, :'userId'::bigint, :'text', :'attachments'::jsonb
        where exists (
          select 1
          from chat_members
          where chat_id = :'chatId'::bigint and user_id = :'userId'::bigint
        )
        returning id, chat_id, sender_id, text, attachments, created_at
      )
      select coalesce((
        select json_build_object(
          'id', c.id::text,
          'chatId', c.chat_id::text,
          'mine', true,
          'senderId', c.sender_id::text,
          'author', u.display_name,
          'text', c.text,
          'time', to_char(c.created_at, 'HH24:MI'),
          'createdAt', c.created_at,
          'status', 'read',
          'attachments', c.attachments
        )
        from created c
        join users u on u.id = c.sender_id
      ), 'null'::json);
      `,
      {
        userId,
        chatId,
        text,
        attachments: JSON.stringify(attachments ?? []),
      },
    );
  }
}

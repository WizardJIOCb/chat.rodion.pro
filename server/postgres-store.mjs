import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const defaultUrl = "postgres://chat:chat@127.0.0.1:55434/chat";

function sqlEscapeString(value) {
  if (value === null || value === undefined) return "NULL";
  const str = String(value);
  // Escape single quotes by doubling them (standard SQL)
  return "'" + str.replace(/'/g, "''") + "'";
}

export class PostgresStore {
  constructor(url = process.env.DATABASE_URL ?? defaultUrl) {
    this.url = url;
  }

  migrate() {
    this.run(readFileSync(join(process.cwd(), "db", "init.sql"), "utf8"));
  }

  run(sql, vars = {}) {
    let finalSql = sql;
    if (vars && Object.keys(vars).length > 0) {
      for (const [key, value] of Object.entries(vars)) {
        // Use a distinct safe placeholder that cannot collide with SQL text
        const ph = "__V_" + key + "__";
        finalSql = finalSql.replaceAll(ph, sqlEscapeString(value));
      }
    }

    const connection = new URL(this.url);
    const password = connection.searchParams.get("password") ?? decodeURIComponent(connection.password);
    connection.password = "";
    connection.searchParams.delete("password");
    const args = ["-X", "-q", "-t", "-A", "-d", connection.href, "-v", "ON_ERROR_STOP=1", "-c", finalSql];

    const result = spawnSync("psql", args, {
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        PGCONNECT_TIMEOUT: "5",
        PGCLIENTENCODING: "UTF8",
        ...(password ? { PGPASSWORD: password } : {}),
      },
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
        values (lower(__V_username__), __V_displayName__, __V_passwordHash__, __V_avatar__)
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
        where username = lower(__V_username__)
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
        where id = __V_userId__::bigint
      ), 'null'::json);
      `,
      { userId },
    );
  }

  createSession({ token, userId, days = 14 }) {
    this.run(
      `
      insert into sessions (token, user_id, expires_at)
      values (__V_token__, __V_userId__::bigint, now() + (__V_days__::int * interval '1 day'));
      `,
      { token, userId, days },
    );
  }

  deleteSession(token) {
    this.run("delete from sessions where token = __V_token__;", { token });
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
        where s.token = __V_token__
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
        where id <> __V_userId__::bigint
          and (
            username ilike '%' || __V_query__ || '%'
            or display_name ilike '%' || __V_query__ || '%'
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
        join chat_members cm on cm.chat_id = c.id and cm.user_id = __V_userId__::bigint
        left join lateral (
          select u.id, u.username, u.display_name, u.avatar
          from chat_members cm_other
          join users u on u.id = cm_other.user_id
          where cm_other.chat_id = c.id
            and cm_other.user_id <> __V_userId__::bigint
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
        where user_low = __V_low__::bigint and user_high = __V_high__::bigint
      ), 'null'::json);
      `,
      { low, high },
    );
    if (existing) return existing;

    return this.json(
      `
      with created as (
        insert into chats (type, created_by)
        values ('direct', __V_userId__::bigint)
        returning id
      ),
      inserted_members as (
        insert into chat_members (chat_id, user_id, role)
        select id, __V_userId__::bigint, 'member' from created
        union all
        select id, __V_otherId__::bigint, 'member' from created
        on conflict do nothing
      ),
      inserted_pair as (
        insert into direct_pairs (chat_id, user_low, user_high)
        select id, __V_low__::bigint, __V_high__::bigint from created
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
        values ('group', __V_title__, __V_userId__::bigint)
        returning id
      )
      select json_build_object('id', id::text)
      from created;
      `,
      { userId, title },
    );

    const uniqueMemberIds = [...new Set([String(userId), ...memberIds.map(String)])].filter((id) =>
      /^\d+$/.test(id),
    );
    for (const memberId of uniqueMemberIds) {
      this.run(
        `
        insert into chat_members (chat_id, user_id, role)
        values (__V_chatId__::bigint, __V_memberId__::bigint, case when __V_memberId__ = __V_userId__ then 'owner' else 'member' end)
        on conflict do nothing;
        `,
        { chatId: chat.id, memberId, userId },
      );
    }
    return chat;
  }

  userIsMember({ userId, chatId }) {
    const out = this.run(
      `
      select coalesce((
        select true
        from chat_members
        where user_id = __V_userId__::bigint and chat_id = __V_chatId__::bigint
      ), false);
      `,
      { userId, chatId },
    );
    return out === "t" || out === "true";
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
            'mine', m.sender_id = __V_userId__::bigint,
            'senderId', m.sender_id::text,
            'author', u.display_name,
            'text', m.text,
            'time', to_char(m.created_at, 'HH24:MI'),
            'createdAt', m.created_at,
            'status', 'read',
            'attachments', m.attachments,
            'replyTo', case
              when reply.id is null then null
              else json_build_object(
                'id', reply.id::text,
                'author', reply_user.display_name,
                'text', case
                  when reply.text <> '' then reply.text
                  when jsonb_array_length(reply.attachments) > 0 then 'Вложение'
                  else 'Сообщение'
                end
              )
            end,
            'reactions', coalesce((
              select json_agg(
                json_build_object(
                  'emoji', grouped.emoji,
                  'count', grouped.count,
                  'active', grouped.active
                )
                order by grouped.emoji
              )
              from (
                select
                  emoji,
                  count(*)::int as count,
                  bool_or(user_id = __V_userId__::bigint) as active
                from message_reactions
                where message_id = m.id
                group by emoji
              ) grouped
            ), '[]'::json)
          ) as item
        from messages m
        join users u on u.id = m.sender_id
        left join messages reply on reply.id = m.reply_to
        left join users reply_user on reply_user.id = reply.sender_id
        where m.chat_id = __V_chatId__::bigint
          and exists (
            select 1
            from chat_members cm
            where cm.chat_id = m.chat_id and cm.user_id = __V_userId__::bigint
          )
        order by m.created_at, m.id
      ) message_rows;
      `,
      { userId, chatId },
    );
  }

  createMessage({ userId, chatId, text, attachments, replyTo }) {
    return this.json(
      `
      with created as (
        insert into messages (chat_id, sender_id, text, attachments, reply_to)
        select
          __V_chatId__::bigint,
          __V_userId__::bigint,
          __V_text__,
          __V_attachments__::jsonb,
          __V_replyTo__::bigint
        where exists (
          select 1
          from chat_members
          where chat_id = __V_chatId__::bigint and user_id = __V_userId__::bigint
        )
          and (
            __V_replyTo__::bigint is null
            or exists (
              select 1
              from messages reply
              where reply.id = __V_replyTo__::bigint and reply.chat_id = __V_chatId__::bigint
            )
          )
        returning id, chat_id, sender_id, text, attachments, reply_to, created_at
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
          'attachments', c.attachments,
          'replyTo', case
            when reply.id is null then null
            else json_build_object(
              'id', reply.id::text,
              'author', reply_user.display_name,
              'text', case
                when reply.text <> '' then reply.text
                when jsonb_array_length(reply.attachments) > 0 then 'Вложение'
                else 'Сообщение'
              end
            )
          end,
          'reactions', '[]'::json
        )
        from created c
        join users u on u.id = c.sender_id
        left join messages reply on reply.id = c.reply_to
        left join users reply_user on reply_user.id = reply.sender_id
      ), 'null'::json);
      `,
      {
        userId,
        chatId,
        text,
        attachments: JSON.stringify(attachments ?? []),
        replyTo: replyTo || null,
      },
    );
  }

  toggleReaction({ userId, messageId, emoji }) {
    return this.json(
      `
      with target as (
        select m.id
        from messages m
        join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = __V_userId__::bigint
        where m.id = __V_messageId__::bigint
      ),
      deleted as (
        delete from message_reactions mr
        using target
        where mr.message_id = target.id
          and mr.user_id = __V_userId__::bigint
          and mr.emoji = __V_emoji__
        returning mr.message_id
      ),
      inserted as (
        insert into message_reactions (message_id, user_id, emoji)
        select id, __V_userId__::bigint, __V_emoji__
        from target
        where not exists (select 1 from deleted)
        on conflict do nothing
        returning message_id
      )
      select coalesce((
        select json_build_object(
          'messageId', target.id::text,
          'reactions', coalesce((
            select json_agg(
              json_build_object(
                'emoji', grouped.emoji,
                'count', grouped.count,
                'active', grouped.active
              )
              order by grouped.emoji
            )
            from (
              select
                emoji,
                count(*)::int as count,
                bool_or(user_id = __V_userId__::bigint) as active
              from message_reactions
              where message_id = target.id
              group by emoji
            ) grouped
          ), '[]'::json)
        )
        from target
      ), 'null'::json);
      `,
      { userId, messageId, emoji },
    );
  }
}

create table if not exists users (
  id bigserial primary key,
  username text not null unique,
  display_name text not null,
  password_hash text not null,
  avatar text,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token text primary key,
  user_id bigint not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists chats (
  id bigserial primary key,
  type text not null check (type in ('direct', 'group')),
  title text,
  created_by bigint references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists chat_members (
  chat_id bigint not null references chats(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);

create table if not exists direct_pairs (
  chat_id bigint primary key references chats(id) on delete cascade,
  user_low bigint not null references users(id) on delete cascade,
  user_high bigint not null references users(id) on delete cascade,
  unique (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists messages (
  id bigserial primary key,
  chat_id bigint not null references chats(id) on delete cascade,
  sender_id bigint not null references users(id) on delete cascade,
  text text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  reply_to bigint references messages(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists message_reactions (
  message_id bigint not null references messages(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create index if not exists idx_sessions_user_id on sessions(user_id);
create index if not exists idx_sessions_expires_at on sessions(expires_at);
create index if not exists idx_chat_members_user_id on chat_members(user_id);
create index if not exists idx_messages_chat_created on messages(chat_id, created_at);
create index if not exists idx_message_reactions_user_id on message_reactions(user_id);
create index if not exists idx_users_search on users using gin (
  to_tsvector('simple', username || ' ' || display_name)
);

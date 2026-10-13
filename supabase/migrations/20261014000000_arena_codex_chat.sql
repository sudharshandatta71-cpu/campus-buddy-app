-- Programming Arena, Codex workspace and account-to-account chat.

-- ── Programming Arena ────────────────────────────────────────────
create table if not exists public.arena_problems (
  id          int primary key,
  slug        text not null unique,
  title       text not null,
  difficulty  text not null check (difficulty in ('easy', 'medium', 'hard')),
  topic       text not null,
  tags        text[] not null default '{}',
  summary     text not null default '',
  ready       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists arena_problems_difficulty_idx on public.arena_problems (difficulty, id);
create index if not exists arena_problems_title_trgm on public.arena_problems using gin (title extensions.gin_trgm_ops);

alter table public.arena_problems enable row level security;
-- Everyone signed in can read the catalogue; only the server (service role) writes it.
drop policy if exists "arena problems readable" on public.arena_problems;
create policy "arena problems readable" on public.arena_problems for select to authenticated using (true);

-- Generated on first open: statement, examples, constraints and hidden tests (verified by running a
-- reference solution). RLS with no policies: only the server's secret key can read it, so hidden tests stay hidden.
create table if not exists public.arena_problem_details (
  problem_id  int primary key references public.arena_problems (id) on delete cascade,
  detail      jsonb not null,
  created_at  timestamptz not null default now()
);
alter table public.arena_problem_details enable row level security;

create table if not exists public.arena_submissions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  problem_id  int not null references public.arena_problems (id) on delete cascade,
  language    text not null,
  code        text not null check (char_length(code) <= 100000),
  status      text not null check (status in ('accepted', 'wrong_answer', 'runtime_error', 'compile_error', 'time_limit')),
  passed      int not null default 0,
  total       int not null default 0,
  runtime_ms  int,
  created_at  timestamptz not null default now()
);
create index if not exists arena_submissions_user_idx on public.arena_submissions (user_id, problem_id, created_at desc);

alter table public.arena_submissions enable row level security;
drop policy if exists "own submissions" on public.arena_submissions;
create policy "own submissions" on public.arena_submissions for select to authenticated using (user_id = (select auth.uid()));
-- Inserts happen on the server after judging (service role), so users can't mark problems solved themselves.

create or replace function public.arena_stats()
returns table (difficulty text, solved bigint, attempted bigint)
language sql stable security invoker set search_path = '' as $$
  select p.difficulty,
         count(distinct s.problem_id) filter (where s.status = 'accepted'),
         count(distinct s.problem_id)
  from public.arena_submissions s
  join public.arena_problems p on p.id = s.problem_id
  where s.user_id = (select auth.uid())
  group by p.difficulty;
$$;

create or replace function public.arena_my_status()
returns table (problem_id int, solved boolean)
language sql stable security invoker set search_path = '' as $$
  select s.problem_id, bool_or(s.status = 'accepted')
  from public.arena_submissions s
  where s.user_id = (select auth.uid())
  group by s.problem_id;
$$;

-- ── Codex (personal files & folders) ─────────────────────────────
create table if not exists public.codex_nodes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  parent_id   uuid references public.codex_nodes (id) on delete cascade,
  kind        text not null check (kind in ('folder', 'file')),
  name        text not null check (char_length(name) between 1 and 120),
  language    text,
  content     text not null default '' check (char_length(content) <= 200000),
  stdin       text not null default '' check (char_length(stdin) <= 50000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists codex_nodes_user_idx on public.codex_nodes (user_id, parent_id);

alter table public.codex_nodes enable row level security;
drop policy if exists "own codex nodes" on public.codex_nodes;
create policy "own codex nodes" on public.codex_nodes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Chat between account holders ─────────────────────────────────
create table if not exists public.chat_connections (
  id          uuid primary key default gen_random_uuid(),
  requester   uuid not null references auth.users (id) on delete cascade,
  addressee   uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint chat_not_self check (requester <> addressee)
);
-- One connection per pair, whichever direction it was requested in.
create unique index if not exists chat_connections_pair_idx
  on public.chat_connections (least(requester, addressee), greatest(requester, addressee));

alter table public.chat_connections enable row level security;
drop policy if exists "see own connections" on public.chat_connections;
create policy "see own connections" on public.chat_connections for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

create table if not exists public.chat_messages (
  id             uuid primary key default gen_random_uuid(),
  connection_id  uuid not null references public.chat_connections (id) on delete cascade,
  sender         uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind           text not null default 'text' check (kind in ('text', 'code')),
  body           text not null check (char_length(body) between 1 and 20000),
  language       text,
  created_at     timestamptz not null default now()
);
create index if not exists chat_messages_conn_idx on public.chat_messages (connection_id, created_at);

create or replace function public.is_chat_member(conn uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.chat_connections c
    where c.id = conn and c.status = 'accepted' and (select auth.uid()) in (c.requester, c.addressee)
  );
$$;
revoke all on function public.is_chat_member(uuid) from public, anon;
grant execute on function public.is_chat_member(uuid) to authenticated;

alter table public.chat_messages enable row level security;
drop policy if exists "members read messages" on public.chat_messages;
create policy "members read messages" on public.chat_messages for select to authenticated
  using (public.is_chat_member(connection_id));
drop policy if exists "members send messages" on public.chat_messages;
create policy "members send messages" on public.chat_messages for insert to authenticated
  with check (sender = (select auth.uid()) and public.is_chat_member(connection_id));

-- Live pair-programming buffer, one per connection.
create table if not exists public.chat_pair_sessions (
  connection_id  uuid primary key references public.chat_connections (id) on delete cascade,
  code           text not null default '' check (char_length(code) <= 100000),
  language       text not null default 'python',
  stdin          text not null default '',
  output         text not null default '',
  updated_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now()
);
alter table public.chat_pair_sessions enable row level security;
drop policy if exists "members use pair session" on public.chat_pair_sessions;
create policy "members use pair session" on public.chat_pair_sessions for all to authenticated
  using (public.is_chat_member(connection_id)) with check (public.is_chat_member(connection_id));

-- Look up a person by their exact Account ID (no browsing or partial matches; e-mail is never exposed).
create or replace function public.find_account(p_account_id text)
returns table (id uuid, full_name text, avatar_url text, account_id text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.avatar_url, p.account_id
  from public.profiles p
  where p.account_id = upper(trim(p_account_id)) and p.id <> (select auth.uid());
$$;
revoke all on function public.find_account(text) from public, anon;
grant execute on function public.find_account(text) to authenticated;

-- Send a request (or re-send one that was rejected earlier).
create or replace function public.chat_request(p_account_id text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  other uuid;
  existing public.chat_connections;
  new_id uuid;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select p.id into other from public.profiles p where p.account_id = upper(trim(p_account_id));
  if other is null then raise exception 'No account has that Account ID'; end if;
  if other = me then raise exception 'That is your own Account ID'; end if;

  select * into existing from public.chat_connections c
   where least(c.requester, c.addressee) = least(me, other) and greatest(c.requester, c.addressee) = greatest(me, other);
  if existing.id is not null then
    if existing.status = 'accepted' then return existing.id; end if;
    if existing.status = 'pending' and existing.addressee = me then
      -- They already asked you: requesting back accepts it.
      update public.chat_connections set status = 'accepted', updated_at = now() where id = existing.id;
      return existing.id;
    end if;
    update public.chat_connections set requester = me, addressee = other, status = 'pending', updated_at = now() where id = existing.id;
    return existing.id;
  end if;
  insert into public.chat_connections (requester, addressee) values (me, other) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.chat_request(text) from public, anon;
grant execute on function public.chat_request(text) to authenticated;

create or replace function public.chat_respond(p_connection uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_connections
     set status = case when p_accept then 'accepted' else 'rejected' end, updated_at = now()
   where id = p_connection and addressee = (select auth.uid()) and status = 'pending';
  if not found then raise exception 'Request not found'; end if;
end;
$$;
revoke all on function public.chat_respond(uuid, boolean) from public, anon;
grant execute on function public.chat_respond(uuid, boolean) to authenticated;

create or replace function public.chat_remove(p_connection uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chat_connections where id = p_connection and (select auth.uid()) in (requester, addressee);
end;
$$;
revoke all on function public.chat_remove(uuid) from public, anon;
grant execute on function public.chat_remove(uuid) to authenticated;

-- Your connections with the other person's public profile and the latest message.
create or replace function public.chat_contacts()
returns table (
  id uuid, status text, incoming boolean, other_id uuid, other_name text, other_avatar text, other_account text,
  last_body text, last_kind text, last_at timestamptz, updated_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.status, c.addressee = (select auth.uid()),
         p.id, p.full_name, p.avatar_url, p.account_id,
         m.body, m.kind, m.created_at, c.updated_at
  from public.chat_connections c
  join public.profiles p on p.id = case when c.requester = (select auth.uid()) then c.addressee else c.requester end
  left join lateral (
    select body, kind, created_at from public.chat_messages mm
    where mm.connection_id = c.id and c.status = 'accepted'
    order by created_at desc limit 1
  ) m on true
  where (select auth.uid()) in (c.requester, c.addressee)
  order by coalesce(m.created_at, c.updated_at) desc;
$$;
revoke all on function public.chat_contacts() from public, anon;
grant execute on function public.chat_contacts() to authenticated;

-- Live updates for chat.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_connections') then
    alter publication supabase_realtime add table public.chat_connections;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chat_pair_sessions') then
    alter publication supabase_realtime add table public.chat_pair_sessions;
  end if;
end $$;

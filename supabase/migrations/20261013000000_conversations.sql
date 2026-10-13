-- ════════════════════════════════════════════════════════════════
--  Campus Buddy — saved, searchable history for every tool
-- ════════════════════════════════════════════════════════════════

create extension if not exists pg_trgm with schema extensions;

create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tool        text not null check (tool in ('chat', 'code-generator', 'code-explainer', 'web-studio', 'summarizer', 'quiz')),
  title       text not null default 'New chat',
  messages    jsonb not null default '[]'::jsonb,
  meta        jsonb not null default '{}'::jsonb,
  content     text not null default '',          -- plain text of all messages, for search
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists conversations_user_recent on public.conversations (user_id, updated_at desc);
create index if not exists conversations_user_tool_recent on public.conversations (user_id, tool, updated_at desc);
create index if not exists conversations_search_trgm
  on public.conversations using gin ((title || ' ' || content) extensions.gin_trgm_ops);

drop trigger if exists conversations_touch_updated_at on public.conversations;
create trigger conversations_touch_updated_at
  before update on public.conversations
  for each row execute function public.touch_updated_at();

alter table public.conversations enable row level security;

drop policy if exists "Conversations: owner full access" on public.conversations;
create policy "Conversations: owner full access"
  on public.conversations for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.conversations from anon;
grant select, insert, update, delete on public.conversations to authenticated;

-- Search the signed-in user's history; returns a short snippet around the match.
create or replace function public.search_conversations(q text default '', p_tool text default null, max_rows int default 60)
returns table (id uuid, tool text, title text, updated_at timestamptz, snippet text)
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    select trim(coalesce(q, '')) as raw,
           '%' || replace(replace(replace(trim(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select c.id, c.tool, c.title, c.updated_at,
         case
           when t.raw = '' or position(lower(t.raw) in lower(c.content)) = 0 then left(c.content, 160)
           else substr(c.content, greatest(1, position(lower(t.raw) in lower(c.content)) - 60), 180)
         end as snippet
  from public.conversations c, term t
  where c.user_id = auth.uid()
    and (p_tool is null or c.tool = p_tool)
    and (t.raw = '' or (c.title || ' ' || c.content) ilike t.pattern)
  order by c.updated_at desc
  limit least(greatest(max_rows, 1), 200);
$$;

revoke all on function public.search_conversations(text, text, int) from public, anon;
grant execute on function public.search_conversations(text, text, int) to authenticated;

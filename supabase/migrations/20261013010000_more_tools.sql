-- Allow history entries for the new tools.
alter table public.conversations drop constraint if exists conversations_tool_check;
alter table public.conversations add constraint conversations_tool_check check (tool in (
  'chat', 'code-generator', 'code-explainer', 'web-studio', 'summarizer', 'quiz',
  'research', 'learn', 'schedule', 'resume', 'interview', 'career', 'jobs', 'buddy'
));

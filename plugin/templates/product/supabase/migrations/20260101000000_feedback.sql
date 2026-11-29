-- Feedback sent from inside the app (the form at the bottom of the help page).
-- Row-level security is on with no policies: only the server (service role) writes or reads it, through
-- apps/web/app/api/feedback, which validates and rate-limits first.
-- Read it with: node "<plugin>/scripts/feedback.mjs" list   (listen and support do this, or use the supabase MCP server)
create table public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  message text not null check (char_length(message) between 3 and 4000),
  email text check (email is null or char_length(email) <= 320),          -- only if the user wants a reply
  page text check (page is null or char_length(page) <= 500),             -- where they were
  user_agent text check (user_agent is null or char_length(user_agent) <= 500),
  -- Set by triage, never by the user:
  kind text not null default 'unsorted' check (kind in ('unsorted', 'bug', 'idea', 'question', 'other')),
  status text not null default 'new' check (status in ('new', 'filed', 'answered', 'closed')),
  issue_url text,                                                         -- the GitHub issue it became
  triaged_at timestamptz
);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create index feedback_status_created_idx on public.feedback (status, created_at desc);

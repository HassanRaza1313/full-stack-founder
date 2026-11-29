-- Feedback sent from inside the app (the help page form, or a button in the app shell).
-- Row-level security is on with no policies: only the server (service role) writes or reads it, through
-- apps/web/app/api/feedback, which validates and rate-limits first. /founder:listen and /founder:support read it.
create table public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('bug', 'idea', 'question', 'other')),
  message text not null check (char_length(message) between 3 and 4000),
  email text check (email is null or char_length(email) <= 320),
  page text check (page is null or char_length(page) <= 500),
  user_agent text check (user_agent is null or char_length(user_agent) <= 500),
  status text not null default 'new' check (status in ('new', 'triaged', 'filed', 'closed')),
  issue_url text
);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create index feedback_status_created_idx on public.feedback (status, created_at desc);

-- Idempotent seed script ensuring the default Phase 2 settings row exists.
insert into public.site_settings (
  id,
  voting_open_contestants,
  voting_open_awards,
  nominees_published,
  registration_open,
  price_per_vote_naira,
  show_vote_counts,
  show_leaders,
  finale_date_text,
  venue_text,
  voting_coming_soon_message,
  nominees_coming_soon_message,
  sticky_bar_text
) values (
  1,
  false,
  false,
  false,
  true,
  1000,
  true,
  true,
  null,
  null,
  'Voting is not live yet. Register your interest now and we will let you know the moment voting opens.',
  'Award nominees will be revealed soon. The full nominee list for award night is coming soon. Register now to get the announcement first and to put a name forward.',
  'Registration is open for Mr & Miss ICON 2026'
)
on conflict (id) do nothing;

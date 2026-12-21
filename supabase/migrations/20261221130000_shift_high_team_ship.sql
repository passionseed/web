-- SHIFT High (PS-343): each team's rocket design, as one number. The colours come from it in
-- code (lib/shift-high/rocket.ts); null means "not rolled yet", and the team's id picks a look.
-- Additive and idempotent: one nullable column, no data changed.

alter table public.shift_high_teams
  add column if not exists ship_seed integer check (ship_seed is null or ship_seed between 1 and 2147483647);

comment on column public.shift_high_teams.ship_seed is
  'The team''s rocket design (lib/shift-high/rocket.ts). Null until the team rolls one.';

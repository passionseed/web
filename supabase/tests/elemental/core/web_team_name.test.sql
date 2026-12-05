-- Elemental short web team names (20261205120000): the web team sync gives a
-- team called "PG" a room named "ทีม PG" instead of skipping it, and a name
-- the island accepts stays as it is. Every id and name here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE FUNCTION pg_temp.signup(p_discord text, p_team uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v uuid := pg_temp.reg('elemental-2026', 'paid', 1);
BEGIN
  UPDATE public.hackathon_event_registrations SET discord_user_id = p_discord, team_id = p_team WHERE id = v;
  RETURN v;
END;
$$;
CREATE FUNCTION pg_temp.hteam(p_name text, p_element text DEFAULT 'fire') RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO public.hackathon_event_teams (event_slug, name, element, element_set_by) VALUES ('elemental-2026', p_name, p_element, 'staff') RETURNING id;
$$;

-- The name rule.
DO $$
BEGIN
  ASSERT public.elemental__web_team_name('Team Alpha') = 'Team Alpha', 'an accepted name stays';
  ASSERT public.elemental__web_team_name('PG') = 'ทีม PG', 'too short: ทีม + the name';
  ASSERT public.elemental__web_team_name('  x  ') = 'ทีม x', 'trimmed first';
  ASSERT public.elemental__web_team_name(repeat('a', 61)) IS NULL, 'too long stays refused';
  ASSERT public.elemental__web_team_name('ab@example.com') IS NULL, 'contact details stay refused';
END $$;

-- The sync makes rooms for short-named teams and leaves good names alone.
DO $$
DECLARE
  t_short uuid := pg_temp.hteam('PG');
  t_good uuid := pg_temp.hteam('Team Bravo', 'water');
  t_bad uuid := pg_temp.hteam('ab@example.com');
  v jsonb;
BEGIN
  PERFORM pg_temp.signup(pg_temp.uid(1), t_short);
  PERFORM pg_temp.signup(pg_temp.uid(2), t_short);
  PERFORM pg_temp.signup(pg_temp.uid(3), t_good);
  PERFORM pg_temp.signup(pg_temp.uid(4), t_bad);
  v := public.elemental_bot_web_team_sync(pg_temp.g_real(), ARRAY[]::text[],
    '{"fire": [1, 2, 3], "water": [4, 5, 6]}'::jsonb);
  ASSERT v ->> 'state' = 'ok', format('sync ran: %s', v);
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE hackathon_team_id = t_short) = 'ทีม PG',
    format('short name gets a team: %s', v);
  ASSERT (SELECT count(*) FROM public.elemental_members m JOIN public.elemental_teams t ON t.id = m.team_id
          WHERE t.hackathon_team_id = t_short) = 2, 'both students on it';
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE hackathon_team_id = t_good) = 'Team Bravo', 'good name unchanged';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_teams WHERE hackathon_team_id = t_bad), 'a contact name still gets no team';

  -- Again with nothing changed: no renames, no new teams.
  v := public.elemental_bot_web_team_sync(pg_temp.g_real(), ARRAY[]::text[], '{"fire": [1, 2, 3], "water": [4, 5, 6]}'::jsonb);
  ASSERT (v ->> 'renamed')::integer = 0, format('no rename on a repeat: %s', v);
  ASSERT coalesce((v -> 'teams' ->> 'new')::integer, 0) = 0, format('no new team on a repeat: %s', v);

  -- The web team renames to another short name: the room follows as ทีม + it.
  UPDATE public.hackathon_event_teams SET name = 'Q' WHERE id = t_short;
  v := public.elemental_bot_web_team_sync(pg_temp.g_real(), ARRAY[]::text[], '{"fire": [1, 2, 3], "water": [4, 5, 6]}'::jsonb);
  ASSERT (SELECT project_name FROM public.elemental_teams WHERE hackathon_team_id = t_short) = 'ทีม Q', format('renamed: %s', v);
END $$;

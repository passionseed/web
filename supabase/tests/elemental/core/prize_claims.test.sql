-- Elemental AirGradient prize claims (20261214150000_elemental_prize_claims.sql).
-- Students are minors: only the server (service role) reads or writes answers.
-- Every value here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

DO $$
DECLARE
  t uuid;
BEGIN
  ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.elemental_prize_claims'::regclass), 'RLS is on';
  ASSERT NOT has_table_privilege('anon', 'public.elemental_prize_claims', 'SELECT'), 'anon cannot read';
  ASSERT NOT has_table_privilege('authenticated', 'public.elemental_prize_claims', 'SELECT'), 'students cannot read';
  ASSERT NOT has_table_privilege('authenticated', 'public.elemental_prize_claims', 'INSERT'), 'students cannot write';
  ASSERT NOT has_table_privilege('elemental_bot', 'public.elemental_prize_claims', 'SELECT'), 'the bot cannot read';

  INSERT INTO public.hackathon_event_teams (event_slug, name) VALUES ('elemental-2026', 'Test Prize Team') RETURNING id INTO t;

  -- A monitor answer needs delivery details and no email.
  BEGIN
    INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice) VALUES ('elemental-2026', t, 'monitor');
    RAISE EXCEPTION 'monitor without delivery details was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice, recipient_name, phone, address, postal_code)
    VALUES ('elemental-2026', t, 'monitor', 'Test Person', '0800000000', 'Test address line', '1234');
    RAISE EXCEPTION 'a 4-digit postal code was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  -- A credit answer needs an email and no delivery details.
  BEGIN
    INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice, credit_email, phone)
    VALUES ('elemental-2026', t, 'credit', 'test@example.invalid', '0800000000');
    RAISE EXCEPTION 'credit with a phone was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice, credit_email)
  VALUES ('elemental-2026', t, 'credit', 'test@example.invalid');

  -- One answer per team: a second insert conflicts, an upsert replaces it.
  BEGIN
    INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice, credit_email)
    VALUES ('elemental-2026', t, 'credit', 'other@example.invalid');
    RAISE EXCEPTION 'a second answer for one team was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO public.elemental_prize_claims (event_slug, hackathon_team_id, choice, recipient_name, phone, address, postal_code, credit_email)
  VALUES ('elemental-2026', t, 'monitor', 'Test Person', '0800000000', 'Test address line', '10330', NULL)
  ON CONFLICT (event_slug, hackathon_team_id) DO UPDATE
    SET choice = excluded.choice, recipient_name = excluded.recipient_name, phone = excluded.phone,
        address = excluded.address, postal_code = excluded.postal_code, credit_email = excluded.credit_email;
  ASSERT (SELECT choice FROM public.elemental_prize_claims WHERE hackathon_team_id = t) = 'monitor', 'the upsert switched the answer';

  -- Only a monitor answer can ship.
  UPDATE public.elemental_prize_claims SET shipped_at = now() WHERE hackathon_team_id = t;
  BEGIN
    UPDATE public.elemental_prize_claims
       SET choice = 'credit', credit_email = 'test@example.invalid', recipient_name = NULL, phone = NULL, address = NULL, postal_code = NULL
     WHERE hackathon_team_id = t;
    RAISE EXCEPTION 'a shipped answer switched to credit';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Staff can clear the contact fields after shipping.
  UPDATE public.elemental_prize_claims
     SET recipient_name = NULL, phone = NULL, address = NULL, postal_code = NULL, note = NULL, credit_email = NULL, cleared_at = now()
   WHERE hackathon_team_id = t;
  ASSERT (SELECT recipient_name IS NULL FROM public.elemental_prize_claims WHERE hackathon_team_id = t), 'contact fields cleared';
END $$;

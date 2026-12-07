-- NYE Escape 2026 — Pre-Seeded House Instance (4 Rooms + 4 Kitchen Tasks)
do $$
declare
  v_game_id uuid;
  v_kitchen_id uuid;
  v_plug_id uuid;
  v_green_id uuid;
  v_hall_id uuid;
begin
  insert into public.games (slug, title, status, midnight_at, timezone)
  values ('nye-2026', 'NYE Escape 2026', 'live', '2027-01-01T00:00:00Z', 'Europe/London')
  on conflict (slug) do update set title = excluded.title
  returning id into v_game_id;

  insert into public.rooms (game_id, slug, name, subtitle, sort_order, entry_code, reward_message)
  values (
    v_game_id, 'the-kitchen', 'The Kitchen', null, 1, '4821',
    'All four Kitchen locks cracked! Grab a top-up and head to your next doorway.'
  )
  on conflict (slug) do update set name = excluded.name
  returning id into v_kitchen_id;

  insert into public.rooms (game_id, slug, name, subtitle, sort_order, entry_code, reward_message)
  values (
    v_game_id, 'the-plug', 'The Plug', 'Playroom / Snug', 2, '7390',
    'You conquered The Plug! Onwards to your next room.'
  )
  on conflict (slug) do update set name = excluded.name
  returning id into v_plug_id;

  insert into public.rooms (game_id, slug, name, subtitle, sort_order, entry_code, reward_message)
  values (
    v_game_id, 'the-green-room', 'The Green Room', null, 3, '5164',
    'The Green Room is unlocked and behind you!'
  )
  on conflict (slug) do update set name = excluded.name
  returning id into v_green_id;

  insert into public.rooms (game_id, slug, name, subtitle, sort_order, entry_code, reward_message)
  values (
    v_game_id, 'the-great-hall', 'The Great Hall', null, 4, '9026',
    'The Great Hall bows to your team!'
  )
  on conflict (slug) do update set name = excluded.name
  returning id into v_hall_id;

  -- Seed the 4 published Kitchen tasks (idempotent reset for kitchen seed)
  delete from public.tasks where room_id = v_kitchen_id;

  insert into public.tasks (
    room_id, sort_order, status, title, prompt, input_type, placeholder, format_hint,
    accepted_answers, answer_parts, hints, physical_dependencies
  ) values
  (
    v_kitchen_id, 1, 'published',
    'The Fridge Magnets & The Elements',
    'Find the silver word magnet above the water dispenser and turn that number into its Periodic Table symbol. Then pair it with the souvenir magnet near the "Notes For Old Beans" board.',
    'text', 'e.g. C-KNOSSOS', 'ELEMENT SYMBOL + MAGNET NAME',
    '["CKNOSSOS", "C-KNOSSOS", "CARBONKNOSSOS"]'::jsonb,
    '[["C", "CARBON"], ["KNOSSOS"]]'::jsonb,
    '[
      {"tier": 1, "text": "Look above the fridge water dispenser for a silver number word magnet.", "penaltySeconds": 30},
      {"tier": 2, "text": "The magnet says SIX — Element 6 on the Periodic Table is Carbon (C).", "penaltySeconds": 60},
      {"tier": 3, "text": "Pair C with the Mediterranean souvenir magnet (Knossos) near the Notes For Old Beans board.", "penaltySeconds": 120}
    ]'::jsonb,
    '["Silver SIX magnet above fridge water dispenser", "Knossos souvenir magnet near Notes For Old Beans board"]'::jsonb
  ),
  (
    v_kitchen_id, 2, 'published',
    'The Hearth & The Casseroles',
    'Read the wooden word mounted beneath the extractor hood, then append the colours of the two lidded casserole pots resting on the range cooker from left to right.',
    'text', 'e.g. WORD COLOUR COLOUR', 'WORD + LEFT COLOUR + RIGHT COLOUR',
    '["CUISINEORANGEWHITE", "CUISINEREDWHITE", "CUISINE ORANGE WHITE", "CUISINE RED WHITE"]'::jsonb,
    '[["CUISINE"], ["ORANGE", "RED"], ["WHITE"]]'::jsonb,
    '[
      {"tier": 1, "text": "Look directly beneath the extractor hood above the range cooker for a carved wooden sign.", "penaltySeconds": 30},
      {"tier": 2, "text": "The wooden sign reads CUISINE. Now check the two lidded pots on the range cooker from left to right.", "penaltySeconds": 60},
      {"tier": 3, "text": "Combine CUISINE + the left pot colour (orange or red) + the right pot colour (white).", "penaltySeconds": 120}
    ]'::jsonb,
    '["Wooden CUISINE sign under extractor hood", "Two lidded casserole pots on range cooker: orange/red on left, white on right (not in use for dinner!)"]'::jsonb
  ),
  (
    v_kitchen_id, 3, 'published',
    'The Arched Windows & The Lawn Game',
    'Name the classic lawn game tucked beside the cream cabinet by the fairy-lit arched windows, followed by the exact number of balls sitting in its stand.',
    'text', 'e.g. GAME 2', 'LAWN GAME + BALL COUNT',
    '["CROQUET2", "CROQUET 2", "CROQUET TWO"]'::jsonb,
    '[["CROQUET"], ["2", "TWO"]]'::jsonb,
    '[
      {"tier": 1, "text": "Walk over to the fairy-lit arched windows and look beside the cream cabinet.", "penaltySeconds": 30},
      {"tier": 2, "text": "It is a classic wooden mallet-and-ball lawn game: croquet.", "penaltySeconds": 60},
      {"tier": 3, "text": "Count the balls currently resting in the stand and append that number to CROQUET.", "penaltySeconds": 120}
    ]'::jsonb,
    '["Croquet set beside cream cabinet by fairy-lit arched windows", "Exactly 2 balls sitting in the stand"]'::jsonb
  ),
  (
    v_kitchen_id, 4, 'published',
    'The Midnight Countdown Lock',
    'Unlock the final 3-digit kitchen code by counting: (1) the angel wings visible in the middle arched window, (2) the silver vertical handles on the upper double-cupboard above the bread bin, and (3) the curved metal cup-handles on the drawer stack to the left of the range cooker.',
    'digits', '000', '3-DIGIT CODE',
    '["224"]'::jsonb,
    '[]'::jsonb,
    '[
      {"tier": 1, "text": "Start with the middle arched window and count the angel wings carefully.", "penaltySeconds": 30},
      {"tier": 2, "text": "Next, look directly above the bread bin at the upper double-cupboard silver vertical handles.", "penaltySeconds": 60},
      {"tier": 3, "text": "Finally, count every curved metal cup-handle on the drawer stack just to the left of the range cooker.", "penaltySeconds": 120}
    ]'::jsonb,
    '["Angel wings visible in middle arched window (2)", "Upper double-cupboard handles above bread bin (2)", "Drawer stack cup-handles left of range cooker (4)"]'::jsonb
  );
  -- Seed preview tasks for remaining rooms if they have no tasks yet
  if not exists (select 1 from public.tasks where room_id = v_plug_id) then
    insert into public.tasks (
      room_id, sort_order, status, title, prompt, input_type, placeholder, format_hint,
      accepted_answers, answer_parts, hints, physical_dependencies
    ) values (
      v_plug_id, 1, 'published',
      'Room Preview — Awaiting Host Photos',
      'Placeholder puzzle for testing end-to-end room transitions and story cutscenes before host photos are uploaded via Gemini. Enter PLUG to clear this preview room.',
      'text', 'Enter PLUG', 'DEMO PLACEHOLDER',
      '["PLUG"]'::jsonb,
      '[["PLUG"]]'::jsonb,
      '[
        {"tier": 1, "text": "Upload room photos in Host Admin to replace this placeholder with real puzzles.", "penaltySeconds": 30},
        {"tier": 2, "text": "Type PLUG to test escaping The Plug.", "penaltySeconds": 60},
        {"tier": 3, "text": "The demo code is PLUG.", "penaltySeconds": 120}
      ]'::jsonb,
      '["Upload room photos and verify puzzles in room"]'::jsonb
    );
  end if;

  if not exists (select 1 from public.tasks where room_id = v_green_id) then
    insert into public.tasks (
      room_id, sort_order, status, title, prompt, input_type, placeholder, format_hint,
      accepted_answers, answer_parts, hints, physical_dependencies
    ) values (
      v_green_id, 1, 'published',
      'Room Preview — Awaiting Host Photos',
      'Placeholder puzzle for testing end-to-end room transitions and story cutscenes before host photos are uploaded via Gemini. Enter GREEN to clear this preview room.',
      'text', 'Enter GREEN', 'DEMO PLACEHOLDER',
      '["GREEN"]'::jsonb,
      '[["GREEN"]]'::jsonb,
      '[
        {"tier": 1, "text": "Upload room photos in Host Admin to replace this placeholder with real puzzles.", "penaltySeconds": 30},
        {"tier": 2, "text": "Type GREEN to test escaping The Green Room.", "penaltySeconds": 60},
        {"tier": 3, "text": "The demo code is GREEN.", "penaltySeconds": 120}
      ]'::jsonb,
      '["Upload room photos and verify puzzles in room"]'::jsonb
    );
  end if;

  if not exists (select 1 from public.tasks where room_id = v_hall_id) then
    insert into public.tasks (
      room_id, sort_order, status, title, prompt, input_type, placeholder, format_hint,
      accepted_answers, answer_parts, hints, physical_dependencies
    ) values (
      v_hall_id, 1, 'published',
      'Room Preview — Awaiting Host Photos',
      'Placeholder puzzle for testing end-to-end room transitions and story cutscenes before host photos are uploaded via Gemini. Enter HALL to clear this preview room.',
      'text', 'Enter HALL', 'DEMO PLACEHOLDER',
      '["HALL"]'::jsonb,
      '[["HALL"]]'::jsonb,
      '[
        {"tier": 1, "text": "Upload room photos in Host Admin to replace this placeholder with real puzzles.", "penaltySeconds": 30},
        {"tier": 2, "text": "Type HALL to test escaping The Great Hall.", "penaltySeconds": 60},
        {"tier": 3, "text": "The demo code is HALL.", "penaltySeconds": 120}
      ]'::jsonb,
      '["Upload room photos and verify puzzles in room"]'::jsonb
    );
  end if;
end $$;

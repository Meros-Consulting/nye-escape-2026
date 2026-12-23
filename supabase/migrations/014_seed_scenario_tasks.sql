-- Migration 014: Tag existing Containment Zero tasks & seed scenario-specific tasks
-- for all 5 remaining story arcs (spy-cipher, time-rift, grand-heist, dino-escape, stillageddon)
-- across all 4 rooms of nye-2026, preserving verified physical answers and room photo crops.

do $$
declare
  v_game_id uuid;
  v_kitchen_id uuid;
  v_plug_id uuid;
  v_green_id uuid;
  v_hall_id uuid;
  v_src record;
  v_spec record;
  v_new_config jsonb;
  v_new_media jsonb;
begin
  select id into v_game_id from public.games where slug = 'nye-2026' limit 1;
  if v_game_id is null then
    return;
  end if;

  select id into v_kitchen_id from public.rooms where game_id = v_game_id and slug = 'the-kitchen' limit 1;
  select id into v_plug_id from public.rooms where game_id = v_game_id and slug = 'the-plug' limit 1;
  select id into v_green_id from public.rooms where game_id = v_game_id and slug = 'the-green-room' limit 1;
  select id into v_hall_id from public.rooms where game_id = v_game_id and slug = 'the-great-hall' limit 1;

  -- 1. Tag existing untagged Containment Zero tasks as 'zombie-outbreak'
  update public.tasks
  set story_id = 'zombie-outbreak'
  where room_id in (v_kitchen_id, v_plug_id, v_green_id, v_hall_id)
    and story_id is null;

  -- 2. Seed scenario-specific tasks for each of the other 5 scenarios (idempotent per scenario+room)
  for v_spec in
    select * from (values
      -- =====================================================================
      -- SPY-CIPHER: Operation: Midnight Cipher (MI6 Handler Zero / Signal Intel)
      -- =====================================================================
      ('spy-cipher', 'the-kitchen', 1,
       'Dead-Drop Botanical Code',
       'MI6 intercepted a coded menu from the Diplomat''s Service Wing. Identify the lower framed botanical specimen on the cookbook shelf to confirm the mole''s fruit cipher.',
       'Select cipher fruit', 'Tap the matching framed artwork', 'noir', 'Dead-Drop Frame', null::text, null::jsonb,
       '[{"tier":1,"text":"Inspect the framed botanical prints resting on the kitchen cookbook shelf.","penaltySeconds":30},{"tier":2,"text":"Ignore the dark figs in the upper frame — check the lower framed artwork beneath it.","penaltySeconds":60},{"tier":3,"text":"The lower frame shows a split pomegranate with red seeds. Select Pomegranate Seed Pods.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-kitchen', 2,
       'Courier Crate Designation',
       'Signal Intel traced a disguised wooden courier crate labelled "Potions" on the counter. Which academic year is stamped on its front face to verify the drop?',
       'Select year', 'Tap the year inscribed on the wooden box', 'noir', 'Courier Crate Intel', null::text, null::jsonb,
       '[{"tier":1,"text":"Scan the dark backsplash beneath the cabinets for a small wooden box.","penaltySeconds":30},{"tier":2,"text":"It is marked Hogwarts School of Witches & Wizardry — read the bottom line.","penaltySeconds":60},{"tier":3,"text":"The inscription reads Third Year Potions. Select Third Year.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-kitchen', 3,
       'Thermal Signal Kettle',
       'The mole''s listening bug is concealed near the bright blue stovetop kettle on the left burner. Scan the kettle with your field camera to log the drop location.',
       'Scan target object', 'Point camera at the blue kettle', null, null,
       'Point your field camera at the bright blue kettle on the left stove.', null::jsonb,
       '[{"tier":1,"text":"Check the left side of the kitchen counter along the stove burners.","penaltySeconds":30},{"tier":2,"text":"Spot the bright blue metal kettle with a black handle sitting on the hob.","penaltySeconds":60},{"tier":3,"text":"Center the blue stovetop kettle in your viewfinder and capture.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-plug', 1,
       'Covert Agency Credential',
       'Inside the Covert Listening Post, authenticate your MI6 clearance by scanning the framed black-and-white print beside the arched window that vows to protect Earth from "the scum of the universe".',
       'Tap to open camera', 'Scan the framed agency print', null, null,
       'Scan the framed Men in Black quote print next to the arched window.', null::jsonb,
       '[{"tier":1,"text":"Look along the yellow wall beside the pointed arched window.","penaltySeconds":30},{"tier":2,"text":"Inspect the 2x3 grid of six white-framed prints to the right of that window.","penaltySeconds":60},{"tier":3,"text":"Scan the middle-left print quoting Men in Black.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-plug', 2,
       'Surveillance Triptych',
       'Our wiretap photo shows a wide three-poster frame directly beneath the large colourful bird print. Which classic film sits dead center as the mole''s recognition signal?',
       'Select A, B, C, or D', 'Tap the center film title', 'noir', 'Wiretap Still #2', null::text, null::jsonb,
       '[{"tier":1,"text":"Check the main gallery wall hanging above the grey sofa.","penaltySeconds":30},{"tier":2,"text":"Locate the wide white frame holding three posters side-by-side under the bird artwork.","penaltySeconds":60},{"tier":3,"text":"The center poster shows a red-haired orphan and her dog — select Annie.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-plug', 3,
       'Listening Post Cipher Lock',
       'Crack the 3-digit syndicate dead-drop combination by counting: (1) framed prints in the 2x3 grid right of the arched window, (2) posters inside the wide frame under the bird print, and (3) framed pictures on the middle shelf of the white corner bookcase.',
       '000', '3-digit cipher code', 'noir', 'Corner Bookcase Intel', null::text, '["GRID","WIDE","SHELF"]'::jsonb,
       '[{"tier":1,"text":"Count the window-side grid, the wide triple frame, and the bookcase middle shelf in order.","penaltySeconds":30},{"tier":2,"text":"The grid holds 6 prints and the wide frame holds 3 posters.","penaltySeconds":60},{"tier":3,"text":"The middle shelf holds 2 frames (silver quote + black stag). Dial 632.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-plug', 4,
       'Extraction Signal Order',
       'To jam the double agent''s uplink, input the gallery wall''s four movie posters in exact order from LEFT to RIGHT.',
       'Tap posters left to right', '4 posters in left-to-right order', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Face the main gallery wall above the grey sofa and read from left to right.","penaltySeconds":30},{"tier":2,"text":"Pulp Fiction sits on the far left; Jaws hangs on the far upper right.","penaltySeconds":60},{"tier":3,"text":"Tap in order: Pulp Fiction, Annie, Trainspotting, Jaws.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-green-room', 1,
       'Safe-Room Acoustic Lock',
       'In the Embassy Safe-Room, count the framed music certificates hanging in a horizontal row above the upright piano to dial the 3-digit clearance code.',
       '004', '3-digit code (e.g. 004)', 'noir', 'Embassy Wall Scan', null::text, '["ZERO","ZERO","CERTS"]'::jsonb,
       '[{"tier":1,"text":"Look above the upright piano on the dark green wall.","penaltySeconds":30},{"tier":2,"text":"Count each framed Associated Board certificate in that horizontal row.","penaltySeconds":60},{"tier":3,"text":"There are 4 framed certificates above the piano. Enter 004.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-green-room', 2,
       'Cavalry Formation Intel',
       'The mole left a grid clue beneath the brass picture lamp. Which layout matches the framed equestrian prints mounted under that gallery light?',
       'Select A, B, C, or D', 'Choose the matching wall layout', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Find the section of wall illuminated by the overhead picture lamp.","penaltySeconds":30},{"tier":2,"text":"Count the horizontal rows and how many horse prints sit in each row.","penaltySeconds":60},{"tier":3,"text":"They hang in 2 rows of 3 framed prints (6 total). Select Option A.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-green-room', 3,
       'Signal Scrambler Orb',
       'Locate the glass plasma sphere resting on the left side of the piano top and capture a clear photo to neutralize the syndicate''s radio scrambler.',
       'Scan target object', 'Snap a photo of the plasma globe', 'noir', 'Scrambler Target',
       'Frame the clear glass plasma globe on top of the left side of the piano.', null::jsonb,
       '[{"tier":1,"text":"Inspect the left-hand top surface of the dark wooden piano.","penaltySeconds":30},{"tier":2,"text":"Spot the clear glass orb sitting beside the jockey figurine.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the plasma globe on the piano and tap capture.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-green-room', 4,
       'Encrypted Dossier Title',
       'The double agent hid a recognition passphrase on the wooden book trolley. Enter the exact title of the humorous book resting face-up on the top shelf.',
       'Enter passphrase title...', '3-word book title', 'noir', 'Trolley Dossier', null::text, null::jsonb,
       '[{"tier":1,"text":"Search the wooden book trolley loaded with stacked books.","penaltySeconds":30},{"tier":2,"text":"Look at the top-left book displayed face-up on the upper shelf.","penaltySeconds":60},{"tier":3,"text":"The cover reads Bad Heir Day. Type BAD HEIR DAY.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-great-hall', 1,
       'Summit Vault Frequency',
       'Inside the Summit Command Hall, read the vertical four-digit code on the dark wooden plaque beside the stairs to unlock the final cipher channel.',
       'Enter 4-digit code', '4-digit vertical code', 'noir', 'Stairwell Plaque', null::text, '["D1","D2","D3","D4"]'::jsonb,
       '[{"tier":1,"text":"Check the dark wall near the base of the staircase for a vertical wooden plaque.","penaltySeconds":30},{"tier":2,"text":"Read the top four digits vertically from top to bottom.","penaltySeconds":60},{"tier":3,"text":"The top four digits read 2-7-0-5. Dial 2705.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-great-hall', 2,
       'Cover Identity Signage',
       'Handler Zero needs visual confirmation of the cover venue. Which sign is mounted directly above the white double doors?',
       'Select correct sign', 'Choose A, B, C, or D', 'noir', 'Doorway Recon', null::text, null::jsonb,
       '[{"tier":1,"text":"Look directly above the white panelled double doors.","penaltySeconds":30},{"tier":2,"text":"The white sign names a classic outdoor festival drinking venue.","penaltySeconds":60},{"tier":3,"text":"The sign reads BEER TENT — select Option B.","penaltySeconds":120}]'::jsonb),

      ('spy-cipher', 'the-great-hall', 3,
       'Summit Sentinel Scan',
       'Complete the final dead-drop verification by scanning the decorative stag head mount centered on the exposed brick fireplace.',
       'Scan target object', 'Snap a photo of the stag mount', 'noir', 'Chimney Sentinel',
       'Capture a clear photo of the decorative stag head mounted on the brick fireplace.', null::jsonb,
       '[{"tier":1,"text":"Look above the wood-burning stove and wooden mantelpiece.","penaltySeconds":30},{"tier":2,"text":"Locate the antlered deer head mounted centrally on the exposed brick.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the stag mount on the brick chimney breast and capture.","penaltySeconds":120}]'::jsonb),

      -- =====================================================================
      -- TIME-RIFT: The Midnight Anomaly (Chrono-Monitor / Archivist Nova)
      -- =====================================================================
      ('time-rift', 'the-kitchen', 1,
       'Alchemist''s Botanical Anchor',
       'Archivist Nova detected a temporal echo on the cookbook shelf in the Alchemist''s Hearth. Which botanical specimen is preserved in the lower framed print?',
       'Select specimen', 'Tap the matching framed print', 'blueprint', 'Chrono-Specimen 01', null::text, null::jsonb,
       '[{"tier":1,"text":"Inspect the framed prints resting on the kitchen cookbook shelf.","penaltySeconds":30},{"tier":2,"text":"The upper frame holds dark figs; focus on the lower frame directly beneath it.","penaltySeconds":60},{"tier":3,"text":"The lower frame depicts a split pomegranate revealing red seeds.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-kitchen', 2,
       'Temporal Elixir Crate',
       'A wooden "Potions" box on the counter has slipped out of its century. Which academic year of Potions study is inscribed on its front face?',
       'Select year', 'Tap the year printed on the crate', 'blueprint', 'Elixir Artifact', null::text, null::jsonb,
       '[{"tier":1,"text":"Look along the counter against the dark backsplash under the cabinets.","penaltySeconds":30},{"tier":2,"text":"The wooden box mentions Hogwarts School of Witches & Wizardry — read the bottom line.","penaltySeconds":60},{"tier":3,"text":"It reads Third Year Potions. Select Third Year.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-kitchen', 3,
       'Chrono-Vessel Calibration',
       'The rift is distorting heat readings on the left stove burner. Scan the bright blue stovetop kettle to stabilize the thermal timeline.',
       'Scan target object', 'Capture the blue stovetop kettle', null, null,
       'Point your chrono-scanner at the bright blue kettle on the left stove.', null::jsonb,
       '[{"tier":1,"text":"Check the left side of the kitchen counter where the stove burners sit.","penaltySeconds":30},{"tier":2,"text":"Find the bright blue metal kettle with a black handle on the hob.","penaltySeconds":60},{"tier":3,"text":"Frame the blue kettle clearly and tap capture to lock the anchor.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-plug', 1,
       'Galactic Timeline Seal',
       'Inside the Clockwork Observatory, verify our dimensional ward by scanning the framed black-and-white print beside the arched window that pledges to protect Earth from "the scum of the universe".',
       'Tap to open camera', 'Scan the framed sci-fi print', null, null,
       'Scan the framed Men in Black quote print next to the arched window.', null::jsonb,
       '[{"tier":1,"text":"Look at the yellow wall beside the pointed arched window.","penaltySeconds":30},{"tier":2,"text":"Examine the 2x3 grid of six white-framed prints to the right of that window.","penaltySeconds":60},{"tier":3,"text":"Scan the middle-left print quoting Men in Black.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-plug', 2,
       'Tri-Era Frame Echo',
       'Chrono-Monitor captured a triple-poster frame beneath the large colourful bird artwork. Which classic film is locked in the center slot?',
       'Select A, B, C, or D', 'Choose the center poster', 'blueprint', 'Temporal Frame Echo', null::text, null::jsonb,
       '[{"tier":1,"text":"Look at the main gallery wall above the grey sofa.","penaltySeconds":30},{"tier":2,"text":"Find the wide white frame holding three movie posters side-by-side.","penaltySeconds":60},{"tier":3,"text":"The center poster is Annie — select Option A.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-plug', 3,
       'Pendulum Gear Frequency',
       'Align the 3-digit chrono-dial by counting fixed anomalies in the room: (1) prints in the 2x3 grid right of the arched window, (2) posters in the wide frame below the bird print, and (3) framed pictures on the middle shelf of the white corner bookcase.',
       '000', '3-digit chrono code', 'blueprint', 'Shelf Anomaly Scan', null::text, '["GRID","TRIO","SHELF"]'::jsonb,
       '[{"tier":1,"text":"Count each group in order: window grid, wide triple frame, bookcase middle shelf.","penaltySeconds":30},{"tier":2,"text":"There are 6 prints in the grid and 3 posters in the wide frame.","penaltySeconds":60},{"tier":3,"text":"The middle shelf holds 2 frames. Set the chrono-dial to 632.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-plug', 4,
       'Timeline Poster Alignment',
       'Restore the fractured cinema timeline by tapping the gallery wall''s four movie posters in order from LEFT to RIGHT.',
       'Tap posters left to right', '4 posters left to right', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Stand facing the gallery wall above the grey sofa and read left to right.","penaltySeconds":30},{"tier":2,"text":"Pulp Fiction anchors the far left; Jaws sits on the far upper right.","penaltySeconds":60},{"tier":3,"text":"Correct order: Pulp Fiction, Annie, Trainspotting, Jaws.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-green-room', 1,
       'Harmonic Conservatory Dial',
       'In the Suspended Conservatory, count the framed music certificates hanging in a row above the upright piano to set the 3-digit harmonic anchor.',
       '004', '3-digit harmonic code', 'blueprint', 'Harmonic Wall Scan', null::text, '["C1","CERTS","C3"]'::jsonb,
       '[{"tier":1,"text":"Look above the upright piano on the dark green wall.","penaltySeconds":30},{"tier":2,"text":"Count each framed Associated Board certificate in the horizontal line.","penaltySeconds":60},{"tier":3,"text":"There are 4 framed certificates side-by-side. Dial 004.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-green-room', 2,
       'Temporal Symmetry Grid',
       'Archivist Nova needs the exact geometric matrix of the framed horse prints illuminated beneath the gallery picture lamp. Which layout matches?',
       'Select A, B, C, or D', 'Tap the matching arrangement', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Find the wall section lit by the overhead picture lamp.","penaltySeconds":30},{"tier":2,"text":"Count the horizontal rows and columns of framed horse prints.","penaltySeconds":60},{"tier":3,"text":"They form 2 rows of 3 framed prints (6 total) — Option A.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-green-room', 3,
       'Quantum Energy Orb',
       'A glowing plasma sphere sits on top of the left side of the piano — it is feeding the rift! Scan the glass orb to harness its charge.',
       'Scan target object', 'Photo-scan the plasma orb', 'blueprint', 'Quantum Orb Target',
       'Take a clear photo of the glass plasma sphere resting on top of the piano.', null::jsonb,
       '[{"tier":1,"text":"Look along the left side of the piano''s top ledge.","penaltySeconds":30},{"tier":2,"text":"Spot the clear glass plasma globe near the jockey figurine.","penaltySeconds":60},{"tier":3,"text":"Frame the plasma orb clearly in your camera and capture.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-green-room', 4,
       'Chronicle of the Loop',
       'An anachronistic humorous book rests face-up on the top shelf of the wooden book trolley. Enter its exact 3-word title to close the paradox.',
       'Enter book title...', '3-word title', 'blueprint', 'Paradox Tome', null::text, null::jsonb,
       '[{"tier":1,"text":"Examine the wooden book trolley stacked with reading material.","penaltySeconds":30},{"tier":2,"text":"Check the book resting face-up at the top left of the upper shelf.","penaltySeconds":60},{"tier":3,"text":"The title is Bad Heir Day. Type BAD HEIR DAY.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-great-hall', 1,
       'Prime Meridian Year Lock',
       'In the Prime Meridian Hall, read the vertical numeric sequence on the wooden plaque near the staircase to lock the 2027 timeline.',
       'Enter 4-digit code', '4-digit timeline code', 'blueprint', 'Meridian Plaque', null::text, '["T1","T2","T3","T4"]'::jsonb,
       '[{"tier":1,"text":"Look on the dark wall beside the foot of the staircase.","penaltySeconds":30},{"tier":2,"text":"Read the top four digits on the wooden plaque vertically from top to bottom.","penaltySeconds":60},{"tier":3,"text":"The top four digits spell 2-7-0-5. Enter 2705.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-great-hall', 2,
       'Portal Threshold Marker',
       'Identify the exact decorative sign mounted above the white double doors so Chrono-Monitor can lock the exit portal coordinates.',
       'Select doorway sign', 'Choose A, B, C, or D', 'blueprint', 'Portal Marker', null::text, null::jsonb,
       '[{"tier":1,"text":"Look up above the white panelled double doors.","penaltySeconds":30},{"tier":2,"text":"The white sign references a festive outdoor gathering tent.","penaltySeconds":60},{"tier":3,"text":"It reads BEER TENT — select Option B.","penaltySeconds":120}]'::jsonb),

      ('time-rift', 'the-great-hall', 3,
       'Hearth Guardian Anchor',
       'Anchor the final chrono-shard by scanning the antlered stag mount centered on the exposed brick fireplace.',
       'Scan target object', 'Snap a photo of the stag mount', 'blueprint', 'Hearth Anchor',
       'Scan the decorative deer/stag head mount centered on the brick fireplace.', null::jsonb,
       '[{"tier":1,"text":"Look directly above the wood-burning stove and wooden mantelpiece.","penaltySeconds":30},{"tier":2,"text":"Find the antlered stag head mounted on the center of the brick chimney.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the stag mount and tap capture.","penaltySeconds":120}]'::jsonb),

      -- =====================================================================
      -- GRAND-HEIST: The Velvet Vault (Crew Comms Ace / Tech Ghost)
      -- =====================================================================
      ('grand-heist', 'the-kitchen', 1,
       'Pantry Art Appraisal',
       'Tech Ghost spotted a framed still-life hiding a micro-sensor on the Silver Pantry cookbook shelf. Which botanical artwork hangs in the lower frame?',
       'Select artwork', 'Tap the matching framed print', 'noir', 'Gallery Asset #1', null::text, null::jsonb,
       '[{"tier":1,"text":"Look at the framed botanical prints resting on the kitchen cookbook shelf.","penaltySeconds":30},{"tier":2,"text":"Skip the dark figs on top and check the lower framed picture underneath.","penaltySeconds":60},{"tier":3,"text":"It is a split pomegranate with red seeds — select Pomegranate Seed Pods.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-kitchen', 2,
       'Collector''s Lockbox Label',
       'Ace spotted a wooden "Potions" keepsake box on the counter that holds a tumbler clue. What academic year is inscribed on its front wooden panel?',
       'Select year', 'Tap the year on the box', 'noir', 'Counter Lockbox', null::text, null::jsonb,
       '[{"tier":1,"text":"Check the wooden box tucked against the dark backsplash beneath the cabinets.","penaltySeconds":30},{"tier":2,"text":"It reads Hogwarts School of Witches & Wizardry — inspect the bottom line.","penaltySeconds":60},{"tier":3,"text":"The box reads Third Year Potions. Select Third Year.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-kitchen', 3,
       'Laser Relay Kettle',
       'Ghost traced a silent alarm wire right behind the bright blue stovetop kettle on the left burner. Snap a photo of the kettle to loop the sensor.',
       'Scan target object', 'Snap a photo of the blue kettle', null, null,
       'Point your camera at the bright blue kettle resting on the left stove.', null::jsonb,
       '[{"tier":1,"text":"Look to the left side of the kitchen counter by the stove burners.","penaltySeconds":30},{"tier":2,"text":"Find the bright blue metal kettle with a black handle on the hob.","penaltySeconds":60},{"tier":3,"text":"Center the blue stovetop kettle in your frame and capture.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-plug', 1,
       'Guard Pass Spoof',
       'In the Security Control Lounge, spoof the guard''s wall badge by scanning the framed black-and-white print beside the arched window promising to protect Earth from "the scum of the universe".',
       'Tap to open camera', 'Scan the framed wall print', null, null,
       'Scan the framed Men in Black quote print next to the arched window.', null::jsonb,
       '[{"tier":1,"text":"Check the yellow wall right next to the pointed arched window.","penaltySeconds":30},{"tier":2,"text":"Look at the 2x3 grid of six white-framed prints beside that window.","penaltySeconds":60},{"tier":3,"text":"Scan the middle-left print quoting Men in Black.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-plug', 2,
       'Vault Decoy Frame',
       'CCTV shows a wide triple-poster frame hanging right beneath the big colourful bird artwork. Which classic film occupies the dead-center panel?',
       'Select A, B, C, or D', 'Pick the center poster', 'noir', 'CCTV Frame Grab', null::text, null::jsonb,
       '[{"tier":1,"text":"Look up at the gallery wall above the grey sofa.","penaltySeconds":30},{"tier":2,"text":"Find the wide white frame with three posters side-by-side under the bird print.","penaltySeconds":60},{"tier":3,"text":"The middle poster is Annie — select Option A.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-plug', 3,
       'Tumbler Pin Combination',
       'Crack the 3-digit Velvet Vault tumbler by counting: (1) framed prints in the 2x3 grid right of the arched window, (2) posters in the wide frame below the bird artwork, and (3) framed pictures on the middle shelf of the white corner bookcase.',
       '000', '3-digit vault tumbler', 'noir', 'Bookcase Tumbler Clue', null::text, '["GRID","TRIO","SHELF"]'::jsonb,
       '[{"tier":1,"text":"Count the window-side grid, the wide triple frame, and the bookcase middle shelf.","penaltySeconds":30},{"tier":2,"text":"You should count 6 in the grid and 3 in the wide frame.","penaltySeconds":60},{"tier":3,"text":"There are 2 framed pictures on the middle shelf. Dial 632.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-plug', 4,
       'Gallery Laser Sequence',
       'Disarm the lounge motion grid by tapping the gallery wall''s four movie posters in exact order from LEFT to RIGHT.',
       'Tap posters left to right', '4 posters left to right', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Face the main gallery wall above the grey sofa and sweep left to right.","penaltySeconds":30},{"tier":2,"text":"Pulp Fiction is on the far left; Jaws sits on the far upper right.","penaltySeconds":60},{"tier":3,"text":"Tap Pulp Fiction, Annie, Trainspotting, Jaws.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-green-room', 1,
       'Collector''s Safe Tumbler',
       'In the Collector''s Gallery, count the framed certificates hanging in a row above the upright piano to dial the 3-digit inner safe pin.',
       '004', '3-digit safe code', 'noir', 'Collector Wall', null::text, '["PIN1","CERTS","PIN3"]'::jsonb,
       '[{"tier":1,"text":"Look on the dark green wall directly above the upright piano.","penaltySeconds":30},{"tier":2,"text":"Count every framed Associated Board certificate in that horizontal row.","penaltySeconds":60},{"tier":3,"text":"There are 4 framed certificates above the piano. Set the dial to 004.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-green-room', 2,
       'Auction Wall Layout',
       'Ace needs to verify the auction wall under the picture lamp before lifting the blueprint. Which grid layout matches the framed horse prints?',
       'Select A, B, C, or D', 'Choose the matching grid', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Locate the wall section lit by the overhead brass picture lamp.","penaltySeconds":30},{"tier":2,"text":"Count the rows and frames per row of the horse prints.","penaltySeconds":60},{"tier":3,"text":"They hang in 2 rows of 3 framed prints (6 total). Pick Option A.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-green-room', 3,
       'Acoustic Sensor Globe',
       'A glass plasma sphere sits on the left side of the piano top, masking the safe''s vibration sensor. Snap a photo of the globe to calibrate our tuner.',
       'Scan target object', 'Snap a photo of the plasma globe', 'noir', 'Sensor Target',
       'Take a clear photo of the glass plasma globe on top of the left side of the piano.', null::jsonb,
       '[{"tier":1,"text":"Look on the top-left surface of the dark wooden piano.","penaltySeconds":30},{"tier":2,"text":"Find the clear glass orb next to the jockey statuette.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the plasma globe on the piano and capture.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-green-room', 4,
       'The Host''s Vault Ledger',
       'Ghost says the safe''s verbal override is the exact title of the humorous book lying face-up on the top shelf of the wooden book trolley.',
       'Enter book title...', '3-word title', 'noir', 'Trolley Ledger', null::text, null::jsonb,
       '[{"tier":1,"text":"Inspect the wooden book trolley filled with stacked books.","penaltySeconds":30},{"tier":2,"text":"Look at the top-left book displayed face-up on the upper shelf.","penaltySeconds":60},{"tier":3,"text":"The cover reads Bad Heir Day. Type BAD HEIR DAY.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-great-hall', 1,
       'Grand Treasury Pin Code',
       'In the Grand Treasury Ballroom, read the vertical four-digit code on the wooden plaque near the staircase to spin open the final vault tumbler.',
       'Enter 4-digit code', '4-digit vault code', 'noir', 'Treasury Plaque', null::text, '["T1","T2","T3","T4"]'::jsonb,
       '[{"tier":1,"text":"Check the dark wall near the bottom of the stairs for a wooden number plaque.","penaltySeconds":30},{"tier":2,"text":"Read the top four numbers vertically from top to bottom.","penaltySeconds":60},{"tier":3,"text":"The top four digits are 2-7-0-5. Enter 2705.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-great-hall', 2,
       'Getaway Doorway Sign',
       'Before the midnight toast, confirm the crew''s getaway exit by identifying the white decorative sign mounted above the double doors.',
       'Select doorway sign', 'Choose A, B, C, or D', 'noir', 'Exit Sign Check', null::text, null::jsonb,
       '[{"tier":1,"text":"Look directly above the white panelled double doors.","penaltySeconds":30},{"tier":2,"text":"The sign names a lively outdoor party tent.","penaltySeconds":60},{"tier":3,"text":"It reads BEER TENT — select Option B.","penaltySeconds":120}]'::jsonb),

      ('grand-heist', 'the-great-hall', 3,
       'Trophy Vault Sentinel',
       'The Velvet Vault''s final optical lock is hidden in the stag head mount centered on the brick fireplace. Scan the mount to claim the Midnight Diamond!',
       'Scan target object', 'Snap a photo of the stag mount', 'noir', 'Vault Trophy',
       'Take a clear photo of the decorative deer/stag head mount on the brick fireplace.', null::jsonb,
       '[{"tier":1,"text":"Look above the wood-burning stove and wooden mantelpiece.","penaltySeconds":30},{"tier":2,"text":"Locate the antlered stag head centered on the exposed brick chimney.","penaltySeconds":60},{"tier":3,"text":"Frame the stag head mount clearly in your camera and capture.","penaltySeconds":120}]'::jsonb),

      -- =====================================================================
      -- DINO-ESCAPE: Apex Breach (Park Ops Sector 9 / Dr. Ellis / Warden Kane)
      -- =====================================================================
      ('dino-escape', 'the-kitchen', 1,
       'Herbivore Feed Specimen',
       'Dr. Ellis needs to log the botanical sample framed on the Feeding Bay cookbook shelf before restoring the fence grid. What is shown in the lower frame?',
       'Select botanical print', 'Tap the matching specimen', 'evidence', 'Paddock Feed Chart', null::text, null::jsonb,
       '[{"tier":1,"text":"Look at the framed botanical prints resting on the kitchen cookbook shelf.","penaltySeconds":30},{"tier":2,"text":"The upper frame depicts dark figs; check the lower frame directly below it.","penaltySeconds":60},{"tier":3,"text":"The lower frame shows a split pomegranate with red seeds.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-kitchen', 2,
       'Tranquilizer Supply Crate',
       'Warden Kane stashed tranquilizer notes beside the wooden "Potions" box on the counter. Which academic year is printed on its front face?',
       'Select year', 'Tap the year on the crate', 'evidence', 'Supply Crate Tag', null::text, null::jsonb,
       '[{"tier":1,"text":"Check the wooden box resting against the dark backsplash under the cabinets.","penaltySeconds":30},{"tier":2,"text":"It reads Hogwarts School of Witches & Wizardry — check the bottom line.","penaltySeconds":60},{"tier":3,"text":"It says Third Year Potions. Select Third Year.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-kitchen', 3,
       'Thermal Decoy Kettle',
       'Raptors track heat! Scan the bright blue stovetop kettle on the left burner to confirm the Feeding Bay thermal decoy is armed.',
       'Scan target object', 'Snap a photo of the blue kettle', null, null,
       'Point your ranger scanner at the bright blue kettle on the left stove.', null::jsonb,
       '[{"tier":1,"text":"Look toward the left side of the kitchen counter by the stove burners.","penaltySeconds":30},{"tier":2,"text":"Spot the bright blue metal kettle with a black handle on the stove top.","penaltySeconds":60},{"tier":3,"text":"Center the blue kettle in your camera and tap capture.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-plug', 1,
       'Ranger Defense Clearance',
       'Inside the Auxiliary Breaker Bunker, verify Sector 9 security by scanning the framed black-and-white print next to the arched window pledging to protect Earth from "the scum of the universe".',
       'Tap to open camera', 'Scan the framed print', null, null,
       'Scan the framed Men in Black quote print next to the arched window.', null::jsonb,
       '[{"tier":1,"text":"Look at the yellow wall beside the pointed arched window.","penaltySeconds":30},{"tier":2,"text":"Check the 2x3 grid of six white-framed prints to the right of that window.","penaltySeconds":60},{"tier":3,"text":"Scan the middle-left print quoting Men in Black.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-plug', 2,
       'Bunker Monitor Trio',
       'Park Ops spotted a wide three-poster frame directly beneath the large colourful bird print. Which classic film sits dead center?',
       'Select A, B, C, or D', 'Pick the center poster', 'evidence', 'Bunker Wall Cam', null::text, null::jsonb,
       '[{"tier":1,"text":"Check the main gallery wall above the grey sofa.","penaltySeconds":30},{"tier":2,"text":"Find the wide white frame holding three posters side-by-side under the bird print.","penaltySeconds":60},{"tier":3,"text":"The center poster is Annie — select Option A.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-plug', 3,
       'High-Voltage Breaker Code',
       'Re-energize the outer paddock fence with the 3-digit breaker code: (1) framed prints in the 2x3 grid right of the arched window, (2) posters inside the wide frame below the bird print, and (3) framed pictures on the middle shelf of the white corner bookcase.',
       '000', '3-digit breaker code', 'evidence', 'Breaker Shelf Count', null::text, '["GRID","WIDE","SHELF"]'::jsonb,
       '[{"tier":1,"text":"Count the window-side grid, the wide triple frame, and the bookcase middle shelf.","penaltySeconds":30},{"tier":2,"text":"The grid has 6 prints and the wide frame has 3 posters.","penaltySeconds":60},{"tier":3,"text":"The bookcase middle shelf holds 2 frames. Dial 632.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-plug', 4,
       'Predator Fence Sequence',
       'Bring the four perimeter zones back online by tapping the gallery wall''s movie posters in order from LEFT to RIGHT.',
       'Tap posters left to right', '4 posters left to right', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Face the main gallery wall above the grey sofa and scan left to right.","penaltySeconds":30},{"tier":2,"text":"Pulp Fiction is on the far left; Jaws is on the far upper right.","penaltySeconds":60},{"tier":3,"text":"Tap Pulp Fiction, Annie, Trainspotting, Jaws.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-green-room', 1,
       'Paddock Gate Calibration',
       'In the Fern-House Raptor Paddock, count the framed certificates mounted in a horizontal row above the upright piano to dial the 3-digit gate lock.',
       '004', '3-digit paddock code', 'evidence', 'Paddock Wall Row', null::text, '["SEC","CERTS","LOCK"]'::jsonb,
       '[{"tier":1,"text":"Look above the upright piano on the dark green wall.","penaltySeconds":30},{"tier":2,"text":"Count each framed Associated Board certificate in that horizontal row.","penaltySeconds":60},{"tier":3,"text":"There are 4 framed certificates above the piano. Dial 004.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-green-room', 2,
       'Raptor Tracking Grid',
       'Warden Kane needs the wall grid pattern beneath the picture lamp to calibrate the motion tracker. Which layout matches the framed horse prints?',
       'Select A, B, C, or D', 'Choose the matching layout', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Find the wall section lit by the overhead picture lamp.","penaltySeconds":30},{"tier":2,"text":"Count the rows and frames per row of the equestrian prints.","penaltySeconds":60},{"tier":3,"text":"They are arranged in 2 rows of 3 framed prints (6 total). Select Option A.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-green-room', 3,
       'Amber Transponder Orb',
       'The storm surge charged up the glass plasma globe on top of the left side of the piano. Scan the sphere to sync the raptor tracking collars!',
       'Scan target object', 'Snap a photo of the plasma globe', 'evidence', 'Transponder Orb',
       'Take a clear photo of the clear glass plasma globe resting on top of the piano.', null::jsonb,
       '[{"tier":1,"text":"Look on the left side of the upright piano''s top surface.","penaltySeconds":30},{"tier":2,"text":"Spot the clear glass plasma globe near the jockey statuette.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the plasma globe and tap capture.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-green-room', 4,
       'Field Logbook Passphrase',
       'Dr. Ellis locked the genetic override behind the title of the humorous book resting face-up on the top shelf of the wooden book trolley. Enter its exact title.',
       'Enter book title...', '3-word title', 'evidence', 'Ranger Field Log', null::text, null::jsonb,
       '[{"tier":1,"text":"Examine the wooden book trolley stacked with books.","penaltySeconds":30},{"tier":2,"text":"Look at the top-left book displayed face-up on the upper shelf.","penaltySeconds":60},{"tier":3,"text":"The cover reads Bad Heir Day. Type BAD HEIR DAY.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-great-hall', 1,
       'Rotunda Siren Code',
       'In the Main Visitor Rotunda, read the vertical four-digit emergency code on the wooden plaque near the stairs to arm the recall siren.',
       'Enter 4-digit code', '4-digit siren code', 'evidence', 'Rotunda Plaque', null::text, '["S1","S2","S3","S4"]'::jsonb,
       '[{"tier":1,"text":"Look on the dark wall near the base of the staircase.","penaltySeconds":30},{"tier":2,"text":"Read the top four numbers on the wooden plaque vertically from top to bottom.","penaltySeconds":60},{"tier":3,"text":"The top four digits spell 2-7-0-5. Dial 2705.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-great-hall', 2,
       'Visitor Center Signage',
       'Park Ops needs to verify which shelter zone is open. Identify the white decorative sign mounted above the double doors.',
       'Select shelter sign', 'Choose A, B, C, or D', 'evidence', 'Rotunda Signage', null::text, null::jsonb,
       '[{"tier":1,"text":"Look directly above the white panelled double doors.","penaltySeconds":30},{"tier":2,"text":"The white sign names a festive outdoor gathering tent.","penaltySeconds":60},{"tier":3,"text":"It reads BEER TENT — select Option B.","penaltySeconds":120}]'::jsonb),

      ('dino-escape', 'the-great-hall', 3,
       'Apex Trophy Scan',
       'Fire the final recall beacon by scanning the antlered deer head mount centered on the exposed brick fireplace.',
       'Scan target object', 'Snap a photo of the deer mount', 'evidence', 'Rotunda Trophy',
       'Take a clear photo of the decorative stag/deer head mount on the brick fireplace.', null::jsonb,
       '[{"tier":1,"text":"Look directly above the wood-burning stove and wooden mantelpiece.","penaltySeconds":30},{"tier":2,"text":"Spot the antlered deer head centered on the brick chimney breast.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the deer mount and tap capture.","penaltySeconds":120}]'::jsonb),

      -- =====================================================================
      -- STILLAGEDDON: Stillageddon (Bay Ops Forge-1 / Chief Fabricator)
      -- =====================================================================
      ('stillageddon', 'the-kitchen', 1,
       'Curing Bay Pigment Check',
       'Bay Ops needs a pigment match from the Powder-Coat Curing Bay bookshelf before releasing the wire-mesh cage. Which botanical specimen is in the lower framed print?',
       'Select specimen', 'Tap the matching framed print', 'blueprint', 'Pigment Reference', null::text, null::jsonb,
       '[{"tier":1,"text":"Check the framed botanical prints resting on the kitchen cookbook shelf.","penaltySeconds":30},{"tier":2,"text":"Skip the dark figs on top and look at the lower framed artwork beneath it.","penaltySeconds":60},{"tier":3,"text":"The lower artwork shows a split pomegranate with red seeds.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-kitchen', 2,
       'Batch Crate Stencil',
       'Chief Fabricator logged the curing batch beside the wooden "Potions" box on the counter. What academic year is stencilled on its front wooden face?',
       'Select year', 'Tap the year on the wooden box', 'blueprint', 'Batch Crate Spec', null::text, null::jsonb,
       '[{"tier":1,"text":"Find the wooden box tucked against the dark backsplash under the cabinets.","penaltySeconds":30},{"tier":2,"text":"It reads Hogwarts School of Witches & Wizardry — check the bottom line.","penaltySeconds":60},{"tier":3,"text":"It reads Third Year Potions. Select Third Year.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-kitchen', 3,
       'Cobalt Powder-Coat Match',
       'Verify our signature cobalt-blue steel finish! Scan the bright blue stovetop kettle on the left burner to pass QC inspection.',
       'Scan target object', 'Snap a photo of the blue kettle', null, null,
       'Point your camera at the bright blue kettle resting on the left stove.', null::jsonb,
       '[{"tier":1,"text":"Look on the left side of the kitchen counter by the stove burners.","penaltySeconds":30},{"tier":2,"text":"Find the bright blue metal kettle with a black handle on the stove top.","penaltySeconds":60},{"tier":3,"text":"Frame the blue kettle clearly and tap capture to pass QC.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-plug', 1,
       'Yard Safety Sign-Off',
       'Inside the Rotary Isolator Alcove, pass Bay Ops safety clearance by scanning the framed black-and-white print beside the arched window pledging to protect Earth from "the scum of the universe".',
       'Tap to open camera', 'Scan the framed print', null, null,
       'Scan the framed Men in Black quote print next to the arched window.', null::jsonb,
       '[{"tier":1,"text":"Look at the yellow wall beside the pointed arched window.","penaltySeconds":30},{"tier":2,"text":"Inspect the 2x3 grid of six white-framed prints to the right of that window.","penaltySeconds":60},{"tier":3,"text":"Scan the middle-left print quoting Men in Black.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-plug', 2,
       'Isolator Panel Centerpiece',
       'Forge-1 telemetry shows a wide triple-poster frame directly beneath the large colourful bird artwork. Which classic film sits dead center?',
       'Select A, B, C, or D', 'Choose the center poster', 'blueprint', 'Alcove Wall Spec', null::text, null::jsonb,
       '[{"tier":1,"text":"Look at the main gallery wall above the grey sofa.","penaltySeconds":30},{"tier":2,"text":"Find the wide white frame holding three posters side-by-side under the bird print.","penaltySeconds":60},{"tier":3,"text":"The center poster is Annie — select Option A.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-plug', 3,
       'Rotary Isolator Switch Code',
       'Unlock the 3-digit rotary isolator by counting yard fixtures: (1) framed prints in the 2x3 grid right of the arched window, (2) posters in the wide frame below the bird print, and (3) framed pictures on the middle shelf of the white corner bookcase.',
       '000', '3-digit isolator code', 'blueprint', 'Alcove Fixture Count', null::text, '["GRID","WIDE","SHELF"]'::jsonb,
       '[{"tier":1,"text":"Count the window-side grid, the wide triple frame, and the bookcase middle shelf.","penaltySeconds":30},{"tier":2,"text":"The grid has 6 prints and the wide frame has 3 posters.","penaltySeconds":60},{"tier":3,"text":"There are 2 framed pictures on the middle shelf. Dial 632.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-plug', 4,
       'Bar-Rack Stacking Order',
       'Keep the long narrow bar-rack inside the chalk line by tapping the gallery wall''s four movie posters in exact order from LEFT to RIGHT.',
       'Tap posters left to right', '4 posters left to right', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Stand facing the main gallery wall above the grey sofa and read left to right.","penaltySeconds":30},{"tier":2,"text":"Pulp Fiction is on the far left; Jaws is on the far upper right.","penaltySeconds":60},{"tier":3,"text":"Tap Pulp Fiction, Annie, Trainspotting, Jaws.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-green-room', 1,
       'Four-Tier Load Gauge',
       'In the Wire-Mesh Staging Cage, count the framed certificates hanging in a row above the upright piano to verify the 3-digit tier gauge.',
       '004', '3-digit load code', 'blueprint', 'Staging Wall Spec', null::text, '["T0","TIERS","T2"]'::jsonb,
       '[{"tier":1,"text":"Look on the dark green wall directly above the upright piano.","penaltySeconds":30},{"tier":2,"text":"Count each framed Associated Board certificate in that horizontal row.","penaltySeconds":60},{"tier":3,"text":"There are 4 framed certificates side-by-side. Set the dial to 004.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-green-room', 2,
       'Pallet Matrix Inspection',
       'Chief Fabricator needs the exact stacking matrix of the framed horse prints beneath the gallery picture lamp. Which layout matches the wall?',
       'Select A, B, C, or D', 'Pick the matching matrix', null, null, null::text, null::jsonb,
       '[{"tier":1,"text":"Locate the wall section lit by the overhead picture lamp.","penaltySeconds":30},{"tier":2,"text":"Count the horizontal rows and columns of framed horse prints.","penaltySeconds":60},{"tier":3,"text":"They hang in 2 rows of 3 framed prints (6 total). Select Option A.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-green-room', 3,
       'Arc-Weld Plasma Sphere',
       'An arc-test glass plasma globe sits on top of the left side of the piano. Scan the sphere to verify static grounding before lifting the cage!',
       'Scan target object', 'Snap a photo of the plasma globe', 'blueprint', 'Static Ground Orb',
       'Take a clear photo of the clear glass plasma globe on top of the piano.', null::jsonb,
       '[{"tier":1,"text":"Look on the top-left surface of the dark wooden piano.","penaltySeconds":30},{"tier":2,"text":"Find the clear glass orb next to the jockey figurine.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the plasma globe and tap capture.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-green-room', 4,
       'Fabrication Manual Title',
       'Bay Ops hid the shift override in the title of the humorous book lying face-up on the top shelf of the wooden book trolley. Enter its exact 3-word title.',
       'Enter book title...', '3-word title', 'blueprint', 'Shift Manual', null::text, null::jsonb,
       '[{"tier":1,"text":"Examine the wooden book trolley stacked with books.","penaltySeconds":30},{"tier":2,"text":"Look at the top-left book displayed face-up on the upper shelf.","penaltySeconds":60},{"tier":3,"text":"The cover reads Bad Heir Day. Type BAD HEIR DAY.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-great-hall', 1,
       'Shutter Override PIN',
       'On the Main Hopper Assembly Floor, read the vertical four-digit code on the wooden plaque near the staircase to release the heavy roller shutters.',
       'Enter 4-digit code', '4-digit shutter PIN', 'blueprint', 'Shutter Plaque', null::text, '["P1","P2","P3","P4"]'::jsonb,
       '[{"tier":1,"text":"Look on the dark wall near the base of the staircase.","penaltySeconds":30},{"tier":2,"text":"Read the top four numbers on the wooden plaque vertically from top to bottom.","penaltySeconds":60},{"tier":3,"text":"The top four digits spell 2-7-0-5. Enter 2705.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-great-hall', 2,
       'Loading Bay Signage',
       'Confirm the post-shift celebration bay by identifying the white decorative sign mounted directly above the double doors.',
       'Select bay sign', 'Choose A, B, C, or D', 'blueprint', 'Bay Door Sign', null::text, null::jsonb,
       '[{"tier":1,"text":"Look directly above the white panelled double doors.","penaltySeconds":30},{"tier":2,"text":"The white sign names a classic outdoor festival tent.","penaltySeconds":60},{"tier":3,"text":"It reads BEER TENT — select Option B.","penaltySeconds":120}]'::jsonb),

      ('stillageddon', 'the-great-hall', 3,
       'Hopper Crest Verification',
       'Complete the Legendary Blue Steel Hopper assembly by scanning the antlered stag mount centered on the exposed brick fireplace.',
       'Scan target object', 'Snap a photo of the stag mount', 'blueprint', 'Assembly Crest',
       'Take a clear photo of the decorative stag/deer head mount on the brick fireplace.', null::jsonb,
       '[{"tier":1,"text":"Look directly above the wood-burning stove and wooden mantelpiece.","penaltySeconds":30},{"tier":2,"text":"Locate the antlered stag head centered on the exposed brick chimney.","penaltySeconds":60},{"tier":3,"text":"Point your camera at the stag mount and tap capture.","penaltySeconds":120}]'::jsonb)
    ) as t(story_id, room_slug, sort_order, title, prompt, placeholder, format_hint, media_filter, media_caption, photo_prompt, dial_labels, hints)
  loop
    select tk.*
    into v_src
    from public.tasks tk
    join public.rooms r on r.id = tk.room_id
    where r.game_id = v_game_id
      and r.slug = v_spec.room_slug
      and tk.story_id = 'zombie-outbreak'
      and tk.sort_order = v_spec.sort_order
    limit 1;

    if not found then
      continue;
    end if;

    -- Skip if already seeded for this room + story + sort_order
    if exists (
      select 1
      from public.tasks tk
      where tk.room_id = v_src.room_id
        and tk.story_id = v_spec.story_id
        and tk.sort_order = v_spec.sort_order
    ) then
      continue;
    end if;

    -- Clone task_config while applying scenario-specific photoTargetPrompt or dialLabels
    v_new_config := v_src.task_config;
    if v_new_config is not null and v_spec.photo_prompt is not null then
      v_new_config := jsonb_set(v_new_config, '{photoTargetPrompt}', to_jsonb(v_spec.photo_prompt), true);
    end if;
    if v_new_config is not null and v_spec.dial_labels is not null then
      v_new_config := jsonb_set(v_new_config, '{dialLabels}', v_spec.dial_labels, true);
    end if;

    -- Clone media_clue while applying scenario-specific filter & caption
    v_new_media := v_src.media_clue;
    if v_new_media is not null then
      if v_spec.media_filter is not null then
        v_new_media := jsonb_set(v_new_media, '{filter}', to_jsonb(v_spec.media_filter), true);
      end if;
      if v_spec.media_caption is not null then
        v_new_media := jsonb_set(v_new_media, '{caption}', to_jsonb(v_spec.media_caption), true);
      end if;
    end if;

    insert into public.tasks (
      room_id,
      story_id,
      sort_order,
      status,
      title,
      prompt,
      input_type,
      task_type,
      task_config,
      media_clue,
      placeholder,
      format_hint,
      accepted_answers,
      answer_parts,
      hints,
      physical_dependencies
    ) values (
      v_src.room_id,
      v_spec.story_id,
      v_spec.sort_order,
      'published',
      v_spec.title,
      v_spec.prompt,
      v_src.input_type,
      v_src.task_type,
      v_new_config,
      v_new_media,
      v_spec.placeholder,
      v_spec.format_hint,
      v_src.accepted_answers,
      v_src.answer_parts,
      v_spec.hints,
      v_src.physical_dependencies
    );
  end loop;
end $$;

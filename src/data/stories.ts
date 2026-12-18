import type { StoryArc, StoryArcId } from "@/types/game";

export const DEFAULT_STORY_ID: StoryArcId = "spy-cipher";

export const STORY_ARC_LIST: StoryArc[] = [
  {
    id: "zombie-outbreak",
    title: "Containment Zero",
    shortTitle: "Zombie Outbreak",
    genreBadge: "Biohazard Thriller",
    tagline:
      "A midnight pathogen has breached the house vents. Synthesize the 4-part cure before the outbreak goes global.",
    commsLabel: "CDC FIELD COMMS",
    theme: {
      accent: "#34D399",
      secondary: "#F59E0B",
      badgeBg: "rgba(52, 211, 153, 0.14)",
      badgeBorder: "rgba(52, 211, 153, 0.38)",
      glow: "rgba(52, 211, 153, 0.22)",
    },
    prologue: {
      headline: "Pathogen Alert: Midnight Breach",
      beats: [
        {
          speaker: "CDC FIELD COMMS",
          text: "{{teamName}}, quarantine sirens just tripped across the estate. Patient Zero's engineered midnight strain is leaking through the vents.",
        },
        {
          speaker: "DR. VANCE // LAB LEAD",
          text: "Four lab sectors hold the components for the counter-serum. Every physical lock you crack in a room stabilizes one piece of the cure.",
        },
      ],
      firstDoorwayReason:
        "Our bio-scanners detected the first stabilized serum component sealed behind {{roomName}} ({{roomCodename}}). Scan the doorway terminal to cycle the quarantine airlock and enter.",
    },
    roomCodenames: {
      "the-kitchen": "Cold-Storage Bio-Galley",
      "the-plug": "Auxiliary Hazmat Den",
      "the-green-room": "Botanical Containment Wing",
      "the-great-hall": "Central Quarantine Atrium",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · FIRST SAMPLE SECURED",
        headline: "Antiserum Base Recovered",
        beats: [
          {
            speaker: "CDC FIELD COMMS",
            text: "Airlock seals in {{escapedRoom}} just dropped green! Cracking the room's security locks released the chilled antiserum canister before the strain could mutate.",
          },
          {
            speaker: "DR. VANCE // LAB LEAD",
            text: "Good work, {{teamName}} — we have a viable base, but the pathogen is already creeping down the corridor. We need the vent override next.",
          },
        ],
        reward: {
          id: "zombie-reward-1",
          actNumber: 1,
          name: "Cryo-Vial Alpha",
          code: "BIO-01",
          description:
            "Stabilized antiserum base extracted from the first containment sector.",
          iconKey: "vial",
        },
        nextDoorwayReason:
          "Sensors show the Bio-Filter Override Key is locked inside {{nextRoom}} ({{nextCodename}}). Unlocking that doorway vents the infected hallway and opens the next lab sector.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · PERIMETER SEALED",
        headline: "Filtration Vents Locked Down",
        beats: [
          {
            speaker: "CDC FIELD COMMS",
            text: "Ventilation dampers across {{escapedRoom}} just slammed shut. You cut the airborne spread in half — the infected perimeter is holding!",
          },
          {
            speaker: "DR. VANCE // LAB LEAD",
            text: "Halfway to a full cure, {{teamName}}. Next we need the pathogen's genetic counter-sequence before midnight triggers the second wave.",
          },
        ],
        reward: {
          id: "zombie-reward-2",
          actNumber: 2,
          name: "Bio-Filter Override Key",
          code: "BIO-02",
          description:
            "Master ventilation seal that halts airborne pathogen spread between wings.",
          iconKey: "shield",
        },
        nextDoorwayReason:
          "The Mutagen Sequence Chip is transmitting from behind the sealed bulkhead of {{nextRoom}} ({{nextCodename}}). Breach the doorway scanner to isolate the genetic sample.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · SEQUENCE DECODED",
        headline: "Counter-Strain Mapped",
        beats: [
          {
            speaker: "DR. VANCE // LAB LEAD",
            text: "Incredible — the puzzles in {{escapedRoom}} unlocked the full mutagen sequence! The antidote formula is 99.8% synthesized.",
          },
          {
            speaker: "CDC FIELD COMMS",
            text: "One final sector left, {{teamName}}. Reach the master dispersal terminal before midnight or the entire city turns.",
          },
        ],
        reward: {
          id: "zombie-reward-3",
          actNumber: 3,
          name: "Mutagen Sequence Chip",
          code: "BIO-03",
          description:
            "Decoded RNA counter-sequence that neutralizes the midnight strain on contact.",
          iconKey: "dna",
        },
        nextDoorwayReason:
          "Only {{nextRoom}} ({{nextCodename}}) houses the estate's master aerosol dispersal console. Unlocking this final doorway lets you deploy the cure house-wide.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · CONTAINMENT ZERO",
        headline: "Outbreak Neutralized!",
        beats: [
          {
            speaker: "CDC FIELD COMMS",
            text: "Dispersal valves in {{escapedRoom}} are firing! Golden neutralizing mist is flooding every vent across the house.",
          },
          {
            speaker: "DR. VANCE // LAB LEAD",
            text: "All pathogen readings just dropped to zero. {{teamName}}, you stopped the zombie apocalypse with minutes to spare before midnight!",
          },
        ],
        reward: {
          id: "zombie-reward-4",
          actNumber: 4,
          name: "Containment Zero Clearance",
          code: "CURE-100",
          description:
            "Master antidote deployed. Humanity enters the new year uninfected.",
          iconKey: "syringe",
        },
        nextDoorwayReason:
          "All quarantine bulkheads are open. Report to the main living-room screen for final debriefing and podium honours.",
        finaleTitle: "Apocalypse Averted!",
        finaleSummary:
          "{{teamName}} recovered every cure component, sealed the vents, and neutralized the midnight pathogen before the clock struck twelve.",
        finaleRankTitle: "Chief Bio-Containment Squad",
      },
    ],
  },
  {
    id: "spy-cipher",
    title: "Operation: Midnight Cipher",
    shortTitle: "Spy Espionage",
    genreBadge: "Espionage Thriller",
    tagline:
      "A double agent fragmented a 4-part launch code across the estate. Recover every shard before the midnight extraction.",
    commsLabel: "MI6 HANDLER // ZERO",
    theme: {
      accent: "#E5B85B",
      secondary: "#38BDF8",
      badgeBg: "rgba(229, 184, 91, 0.14)",
      badgeBorder: "rgba(229, 184, 91, 0.40)",
      glow: "rgba(229, 184, 91, 0.22)",
    },
    prologue: {
      headline: "Eyes Only: The Mole Is Inside",
      beats: [
        {
          speaker: "MI6 HANDLER // ZERO",
          text: "Welcome to the estate, {{teamName}}. A rogue syndicate mole just split the Midnight Launch Cipher into four encrypted dead-drops hidden across this house.",
        },
        {
          speaker: "SIGNAL INTEL",
          text: "Their extraction chopper arrives at midnight. Crack each room's field puzzles to pull the cipher shards before the mole vanishes.",
        },
      ],
      firstDoorwayReason:
        "Our wiretap traced the first encrypted dead-drop to {{roomName}} ({{roomCodename}}). Scan the doorway terminal to spoof the syndicate's biometric lock and slip inside.",
    },
    roomCodenames: {
      "the-kitchen": "Diplomat's Service Wing",
      "the-plug": "Covert Listening Post",
      "the-green-room": "Embassy Safe-Room",
      "the-great-hall": "Summit Command Hall",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · FIRST DEAD-DROP",
        headline: "Cipher Shard I Intercepted",
        beats: [
          {
            speaker: "MI6 HANDLER // ZERO",
            text: "Clean sweep in {{escapedRoom}}, {{teamName}}. Your answers bypassed the mole's decoy lock and pulled the first cipher shard straight off the wire.",
          },
          {
            speaker: "SIGNAL INTEL",
            text: "The shard just revealed a burst transmission from elsewhere in the house — the mole knows someone is on their trail.",
          },
        ],
        reward: {
          id: "spy-reward-1",
          actNumber: 1,
          name: "Cipher Shard I",
          code: "KEY-A7",
          description:
            "First encrypted frequency key recovered from the syndicate dead-drop.",
          iconKey: "key",
        },
        nextDoorwayReason:
          "The decrypted ping points straight to {{nextRoom}} ({{nextCodename}}), where the mole hid their extraction microfilm. Unlocking that door spoofs the hallway cameras so you can intercept it.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · COVER BLOWN",
        headline: "Extraction Route Uncovered",
        beats: [
          {
            speaker: "SIGNAL INTEL",
            text: "Microfilm from {{escapedRoom}} is live on our screens! We now have the mole's rooftop pickup coordinates and radio channel.",
          },
          {
            speaker: "MI6 HANDLER // ZERO",
            text: "Sharp work, {{teamName}}. Two shards down, two to go — grab the signal scrambler next so the mole can't transmit the code.",
          },
        ],
        reward: {
          id: "spy-reward-2",
          actNumber: 2,
          name: "Dead-Drop Microfilm",
          code: "DOC-02",
          description:
            "Classified syndicate dossier detailing the midnight extraction flight path.",
          iconKey: "file",
        },
        nextDoorwayReason:
          "The mole's Signal Scrambler Core is stashed behind the secure door of {{nextRoom}} ({{nextCodename}}). Breaching that doorway lets you cut their encrypted uplink.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · UPLINK JAMMED",
        headline: "Syndicate Signal Hijacked",
        beats: [
          {
            speaker: "MI6 HANDLER // ZERO",
            text: "Boom — {{escapedRoom}}'s relay is ours! The mole's uplink just went dead and their chopper is circling blind.",
          },
          {
            speaker: "SIGNAL INTEL",
            text: "One final cipher shard remains, {{teamName}}. Secure it now and we lock the mole out of the launch vault permanently.",
          },
        ],
        reward: {
          id: "spy-reward-3",
          actNumber: 3,
          name: "Signal Scrambler Core",
          code: "SIG-03",
          description:
            "Tactical jammer severing the double agent's midnight radio link.",
          iconKey: "radio",
        },
        nextDoorwayReason:
          "The Master Cipher Dossier is sealed inside {{nextRoom}} ({{nextCodename}}). Unlocking this final doorway puts your team face-to-face with the mole's last vault.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · MISSION ACCOMPLISHED",
        headline: "Midnight Cipher Secured!",
        beats: [
          {
            speaker: "MI6 HANDLER // ZERO",
            text: "All four cipher shards locked in from {{escapedRoom}}! The launch codes are back in allied hands and the syndicate extraction just aborted.",
          },
          {
            speaker: "SIGNAL INTEL",
            text: "Outstanding fieldcraft, {{teamName}}. Pour a martini — shaken, not stirred — and head to headquarters for the final standings.",
          },
        ],
        reward: {
          id: "spy-reward-4",
          actNumber: 4,
          name: "Master Cipher Dossier",
          code: "TOP-00",
          description:
            "Complete 4-part Midnight Cipher assembled and authenticated.",
          iconKey: "award",
        },
        nextDoorwayReason:
          "Mission complete. Return to the living-room TV for the classified debrief and podium reveal.",
        finaleTitle: "Cipher Secured!",
        finaleSummary:
          "{{teamName}} outsmarted the syndicate mole, assembled all four cipher shards, and shut down the midnight extraction.",
        finaleRankTitle: "Double-Zero Field Operatives",
      },
    ],
  },
  {
    id: "time-rift",
    title: "The Midnight Anomaly",
    shortTitle: "Time Rift",
    genreBadge: "Sci-Fi Mystery",
    tagline:
      "The house clock has fractured time itself. Anchor 4 chrono-shards before midnight traps everyone in an endless loop.",
    commsLabel: "CHRONO-MONITOR",
    theme: {
      accent: "#A78BFA",
      secondary: "#22D3EE",
      badgeBg: "rgba(167, 139, 250, 0.14)",
      badgeBorder: "rgba(167, 139, 250, 0.40)",
      glow: "rgba(167, 139, 250, 0.24)",
    },
    prologue: {
      headline: "Temporal Fracture Detected",
      beats: [
        {
          speaker: "CHRONO-MONITOR",
          text: "Warning, {{teamName}} — the antique clockwork inside this house just tore open a temporal rift. 2026 is looping back on itself!",
        },
        {
          speaker: "ARCHIVIST NOVA",
          text: "Four rooms have drifted out of phase. Solving the hidden patterns in each room anchors a piece of the timeline back into place.",
        },
      ],
      firstDoorwayReason:
        "A shimmering chrono-static field is blocking {{roomName}} ({{roomCodename}}). Scanning the doorway seal collapses the distortion so your team can step inside.",
    },
    roomCodenames: {
      "the-kitchen": "Alchemist's Hearth",
      "the-plug": "Clockwork Observatory",
      "the-green-room": "Suspended Conservatory",
      "the-great-hall": "Prime Meridian Hall",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · FIRST ANCHOR SET",
        headline: "Chrono-Shard Stabilized",
        beats: [
          {
            speaker: "CHRONO-MONITOR",
            text: "Time distortion inside {{escapedRoom}} just snapped back to 1.00x! The room's final lock crystallized a glowing Chrono-Shard.",
          },
          {
            speaker: "ARCHIVIST NOVA",
            text: "Well done, {{teamName}} — the clocks stopped spinning backwards, but three more rooms are still slipping out of sync.",
          },
        ],
        reward: {
          id: "time-reward-1",
          actNumber: 1,
          name: "Chrono-Shard",
          code: "TMP-01",
          description:
            "Crystallized fragment of stabilized midnight time pulled from the first rift.",
          iconKey: "clock",
        },
        nextDoorwayReason:
          "The Aether Pendulum Gear is trapped behind the time-locked threshold of {{nextRoom}} ({{nextCodename}}). Unlocking that doorway bridges the temporal gap.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · CLOCKWORK REALIGNED",
        headline: "Pendulum Resonance Restored",
        beats: [
          {
            speaker: "ARCHIVIST NOVA",
            text: "The gear from {{escapedRoom}} locked cleanly into the house timeline! You can practically hear the midnight chime steadying.",
          },
          {
            speaker: "CHRONO-MONITOR",
            text: "Temporal stability at 50%, {{teamName}}. Next, locate the Quantum Compass to align the rift's focal point.",
          },
        ],
        reward: {
          id: "time-reward-2",
          actNumber: 2,
          name: "Aether Pendulum Gear",
          code: "TMP-02",
          description:
            "Precision clockwork regulator synchronizing the estate's fractured seconds.",
          iconKey: "cog",
        },
        nextDoorwayReason:
          "Our rift telemetry places the Quantum Compass inside {{nextRoom}} ({{nextCodename}}). Scanning its doorway seal opens a stable portal into the room.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · RIFT FOCUSED",
        headline: "Timeline Convergence Ready",
        beats: [
          {
            speaker: "CHRONO-MONITOR",
            text: "Quantum Compass online from {{escapedRoom}}! All three anchors are resonating in harmony — the rift's core is finally exposed.",
          },
          {
            speaker: "ARCHIVIST NOVA",
            text: "One doorway stands between you and 2027, {{teamName}}. Seal the final chamber before the loop resets!",
          },
        ],
        reward: {
          id: "time-reward-3",
          actNumber: 3,
          name: "Quantum Compass",
          code: "TMP-03",
          description:
            "Alignment lens pointing directly to the heart of the midnight anomaly.",
          iconKey: "compass",
        },
        nextDoorwayReason:
          "The final Timeline Key is suspended inside {{nextRoom}} ({{nextCodename}}). Unlocking this last doorway lets you close the fracture for good.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · TIMELINE RESTORED",
        headline: "2027 Unlocked!",
        beats: [
          {
            speaker: "CHRONO-MONITOR",
            text: "The final anchor in {{escapedRoom}} snapped into place! The rift collapses in a burst of golden starlight.",
          },
          {
            speaker: "ARCHIVIST NOVA",
            text: "Midnight flows forward once more, {{teamName}}. You rescued the entire new year from the loop!",
          },
        ],
        reward: {
          id: "time-reward-4",
          actNumber: 4,
          name: "2027 Timeline Key",
          code: "ERA-27",
          description:
            "Master chrono-key proving the midnight anomaly is sealed forever.",
          iconKey: "sparkles",
        },
        nextDoorwayReason:
          "The timeline is whole. Head to the main TV screen to witness the final countdown and podium.",
        finaleTitle: "Timeline Restored!",
        finaleSummary:
          "{{teamName}} anchored all four chrono-shards, collapsed the midnight anomaly, and cleared the path to 2027.",
        finaleRankTitle: "Keepers of Midnight",
      },
    ],
  },
  {
    id: "grand-heist",
    title: "The Velvet Vault",
    shortTitle: "Grand Heist",
    genreBadge: "Luxury Caper",
    tagline:
      "The Midnight Diamond is locked behind a 4-tumbler estate vault. Outwit the security wings before the champagne toast.",
    commsLabel: "CREW COMMS // ACE",
    theme: {
      accent: "#FB7185",
      secondary: "#E5B85B",
      badgeBg: "rgba(251, 113, 133, 0.14)",
      badgeBorder: "rgba(251, 113, 133, 0.40)",
      glow: "rgba(251, 113, 133, 0.22)",
    },
    prologue: {
      headline: "The Score of the Century",
      beats: [
        {
          speaker: "CREW COMMS // ACE",
          text: "Alright {{teamName}}, keep your tuxes sharp. The eccentric host hid the legendary Midnight Diamond behind four interlocking room tumblers.",
        },
        {
          speaker: "TECH // GHOST",
          text: "No crowbars needed — crack the clues in each wing to disarm the security grid and walk out before the midnight toast.",
        },
      ],
      firstDoorwayReason:
        "The first security relay sits inside {{roomName}} ({{roomCodename}}). Scan the doorway panel to loop the CCTV feed and slip past the sensors undetected.",
    },
    roomCodenames: {
      "the-kitchen": "Silver Pantry Vault",
      "the-plug": "Security Control Lounge",
      "the-green-room": "Collector's Gallery",
      "the-great-hall": "Grand Treasury Ballroom",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · LASERS BYPASSED",
        headline: "First Security Wing Disarmed",
        beats: [
          {
            speaker: "TECH // GHOST",
            text: "Smooth as silk! Cracking {{escapedRoom}} tripped the hallway laser grid off-line and dropped the first vault bypass right into our pocket.",
          },
          {
            speaker: "CREW COMMS // ACE",
            text: "One tumbler down, three to go, {{teamName}}. Stay cool and grab the master blueprint next.",
          },
        ],
        reward: {
          id: "heist-reward-1",
          actNumber: 1,
          name: "Laser Grid Bypass",
          code: "VLT-01",
          description:
            "Optical sensor spoofer that keeps the estate's silent alarms asleep.",
          iconKey: "eye",
        },
        nextDoorwayReason:
          "The Master Blueprint Fragment is stashed in {{nextRoom}} ({{nextCodename}}). Unlocking that doorway overrides the magnetic latch so your crew can move in.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · BLUEPRINT LIFTED",
        headline: "Vault Tumbler Map Acquired",
        beats: [
          {
            speaker: "CREW COMMS // ACE",
            text: "We've got the blueprint from {{escapedRoom}}! Every tumbler pin and counterweight in the Velvet Vault is laid bare.",
          },
          {
            speaker: "TECH // GHOST",
            text: "Halfway to the diamond, {{teamName}}. Next up: the acoustic tuner to crack the inner safe without a sound.",
          },
        ],
        reward: {
          id: "heist-reward-2",
          actNumber: 2,
          name: "Master Blueprint Fragment",
          code: "VLT-02",
          description:
            "Original architectural schematics showing the Velvet Vault's hidden tumblers.",
          iconKey: "map",
        },
        nextDoorwayReason:
          "The Acoustic Safe-Cracker is locked inside {{nextRoom}} ({{nextCodename}}). Scan the doorway lock to spoof the guard pass and claim it.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · INNER SAFE PRIMED",
        headline: "Final Tumbler Tuned",
        beats: [
          {
            speaker: "TECH // GHOST",
            text: "Jackpot in {{escapedRoom}}! The acoustic tuner is dialed in — three of four tumblers just clicked open across the estate.",
          },
          {
            speaker: "CREW COMMS // ACE",
            text: "One last room stands between {{teamName}} and the Midnight Diamond. Let's bring this caper home.",
          },
        ],
        reward: {
          id: "heist-reward-3",
          actNumber: 3,
          name: "Acoustic Safe-Cracker",
          code: "VLT-03",
          description:
            "Precision resonance tuner calibrated to the Velvet Vault's final lock.",
          iconKey: "lock",
        },
        nextDoorwayReason:
          "The Velvet Vault's inner chamber awaits inside {{nextRoom}} ({{nextCodename}}). Unlocking this final doorway drops the last barrier to the Midnight Diamond.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · CLEAN GETAWAY",
        headline: "The Midnight Diamond Is Yours!",
        beats: [
          {
            speaker: "CREW COMMS // ACE",
            text: "The final tumbler in {{escapedRoom}} just swung wide! The Velvet Vault is empty and not a single alarm rang.",
          },
          {
            speaker: "TECH // GHOST",
            text: "Legendary work, {{teamName}}. Slip back to the party like nothing happened and check the TV for the final heist leaderboard!",
          },
        ],
        reward: {
          id: "heist-reward-4",
          actNumber: 4,
          name: "The Midnight Diamond",
          code: "GEM-26",
          description:
            "Priceless jewel lifted cleanly from the Velvet Vault before midnight.",
          iconKey: "gem",
        },
        nextDoorwayReason:
          "Clean getaway complete! Head to the living-room TV for the final podium reveal.",
        finaleTitle: "Clean Getaway!",
        finaleSummary:
          "{{teamName}} bypassed every laser, cracked all four tumblers, and walked off with the Midnight Diamond before the toast.",
        finaleRankTitle: "Masterminds of the Velvet Vault",
      },
    ],
  },
  {
    id: "dino-escape",
    title: "Apex Breach",
    shortTitle: "Dino Escape",
    genreBadge: "Prehistoric Thriller",
    tagline:
      "A midnight storm knocked out the estate's electric fences. Restore all 4 security relays before the escaped dinosaurs breach the house.",
    commsLabel: "PARK OPS // SECTOR 9",
    theme: {
      accent: "#F59E0B",
      secondary: "#22C55E",
      badgeBg: "rgba(245, 158, 11, 0.14)",
      badgeBorder: "rgba(245, 158, 11, 0.42)",
      glow: "rgba(245, 158, 11, 0.24)",
    },
    prologue: {
      headline: "Fence Failure: Paddock Breach",
      beats: [
        {
          speaker: "PARK OPS // SECTOR 9",
          text: "{{teamName}}, lightning just fried the main perimeter grid! High-voltage fences are down and motion sensors are lighting up across the grounds.",
        },
        {
          speaker: "DR. ELLIS // PALEOBIOLOGY",
          text: "The raptors are testing the doors and the T-Rex is loose in the rain. Four containment relays across the house will bring the fences back online.",
        },
      ],
      firstDoorwayReason:
        "Our grid diagnostics trace the first emergency breaker key to {{roomName}} ({{roomCodename}}). Scan the doorway terminal to engage the blast lock and get inside.",
    },
    roomCodenames: {
      "the-kitchen": "Feeding Bay & Cold Prep",
      "the-plug": "Auxiliary Breaker Bunker",
      "the-green-room": "Fern-House Raptor Paddock",
      "the-great-hall": "Main Visitor Rotunda",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · FENCE GRID PRIMED",
        headline: "Substation Breaker Restored",
        beats: [
          {
            speaker: "PARK OPS // SECTOR 9",
            text: "Breaker bank in {{escapedRoom}} just snapped online! Ten thousand volts are humming through the outer fence line again.",
          },
          {
            speaker: "WARDEN KANE // CONTAINMENT",
            text: "Nice work, {{teamName}} — that pushed the T-Rex back from the patio, but two raptors slipped inside the inner perimeter. We need the motion tracker next.",
          },
        ],
        reward: {
          id: "dino-reward-1",
          actNumber: 1,
          name: "Amber Grid Key",
          code: "REX-01",
          description:
            "High-voltage isolation key that re-energizes the outer paddock fence lines.",
          iconKey: "key",
        },
        nextDoorwayReason:
          "The Seismic Motion Tracker is locked inside {{nextRoom}} ({{nextCodename}}). Unlocking that doorway restores thermal sweeps across the rain-soaked courtyard.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · MOTION SENSORS ONLINE",
        headline: "Thermal Perimeter Locked",
        beats: [
          {
            speaker: "DR. ELLIS // PALEOBIOLOGY",
            text: "Acoustic radar from {{escapedRoom}} is live! I can see every raptor heat signature moving through the ferns outside the windows.",
          },
          {
            speaker: "WARDEN KANE // CONTAINMENT",
            text: "Halfway to full lockdown, {{teamName}}. Next we need the genetic transponder key so the sonic lure only calls the escaped predators.",
          },
        ],
        reward: {
          id: "dino-reward-2",
          actNumber: 2,
          name: "Seismic Motion Tracker",
          code: "REX-02",
          description:
            "Acoustic radar unit that pinpoints raptor pack movement through heavy storm rain.",
          iconKey: "radio",
        },
        nextDoorwayReason:
          "The Amber DNA Override chip is sealed inside {{nextRoom}} ({{nextCodename}}). Scan the doorway terminal to secure the transponder frequency.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · SONIC LURE ARMED",
        headline: "Apex Transponder Synced",
        beats: [
          {
            speaker: "DR. ELLIS // PALEOBIOLOGY",
            text: "Brilliant — the puzzles in {{escapedRoom}} unlocked the Amber DNA Override! Every predator collar is locked onto our recall frequency.",
          },
          {
            speaker: "PARK OPS // SECTOR 9",
            text: "One final sector left, {{teamName}}. Reach the master recall console before the storm surge knocks out the backup generator.",
          },
        ],
        reward: {
          id: "dino-reward-3",
          actNumber: 3,
          name: "Amber DNA Override",
          code: "REX-03",
          description:
            "Encrypted genetic transponder key synced to the apex predators' tracking collars.",
          iconKey: "dna",
        },
        nextDoorwayReason:
          "Only {{nextRoom}} ({{nextCodename}}) holds the estate's master recall siren. Unlocking this final doorway lets you herd every dinosaur back behind the gates.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · CONTAINMENT RESTORED",
        headline: "Apex Predators Secured!",
        beats: [
          {
            speaker: "WARDEN KANE // CONTAINMENT",
            text: "The recall beacon in {{escapedRoom}} just fired! The T-Rex and raptors followed the sonic pulse straight back through the paddock gates — locks are green!",
          },
          {
            speaker: "DR. ELLIS // PALEOBIOLOGY",
            text: "Outstanding work, {{teamName}}. The storm is clearing and the estate is safe — head to the living-room TV for the final ranger debrief!",
          },
        ],
        reward: {
          id: "dino-reward-4",
          actNumber: 4,
          name: "Park Master Beacon",
          code: "REX-26",
          description:
            "High-frequency containment beacon that safely returned every escaped dinosaur to Sector 9.",
          iconKey: "shield",
        },
        nextDoorwayReason:
          "Containment restored! Head to the living-room TV to see your final ranger ranking.",
        finaleTitle: "Perimeter Secured!",
        finaleSummary:
          "{{teamName}} restored the high-voltage grid, tracked the raptors through the storm, and lured the T-Rex safely back into containment.",
        finaleRankTitle: "Apex Containment Rangers",
      },
    ],
  },
  {
    id: "stillageddon",
    title: "Stillageddon",
    shortTitle: "Stillageddon",
    genreBadge: "Industrial Disaster",
    tagline:
      "The fabrication bay shutters have slammed shut before midnight. Assemble 4 powder-coated blue steel stillage units into the Legendary Hopper to escape.",
    commsLabel: "BAY OPS // FORGE-1",
    theme: {
      accent: "#3B82F6",
      secondary: "#F59E0B",
      badgeBg: "rgba(59, 130, 246, 0.14)",
      badgeBorder: "rgba(59, 130, 246, 0.42)",
      glow: "rgba(59, 130, 246, 0.26)",
    },
    prologue: {
      headline: "Bay Lockdown: Zero Room for Error",
      beats: [
        {
          speaker: "BAY OPS // FORGE-1",
          text: "{{teamName}}, the heavy roller shutters just slammed shut! Red strobes are pulsing over a lone cobalt-blue open stillage frame and the rotary isolator switch.",
        },
        {
          speaker: "CHIEF FABRICATOR // YARD LEAD",
          text: "One frame. Four tiers. Zero room for error. Only by assembling the complete Blue Steel Hopper before midnight can we override the bay lock and escape.",
        },
      ],
      firstDoorwayReason:
        "Our workshop manifest traces the first Containment Mesh unit to {{roomName}} ({{roomCodename}}). Scan the doorway terminal to release the magnetic shutter lock.",
    },
    roomCodenames: {
      "the-kitchen": "Powder-Coat Curing Bay",
      "the-plug": "Rotary Isolator Alcove",
      "the-green-room": "Wire-Mesh Staging Cage",
      "the-great-hall": "Main Hopper Assembly Floor",
    },
    chapters: [
      {
        actNumber: 1,
        actLabel: "ACT I · CONTAINMENT MESH ACQUIRED",
        headline: "The Mesh Relic Secured",
        beats: [
          {
            speaker: "BAY OPS // FORGE-1",
            text: "Spotlight's on in {{escapedRoom}}! You've secured the bright-blue wire-mesh stillage cage—solid steel floor, four square corner posts, zero structural compromise.",
          },
          {
            speaker: "CHIEF FABRICATOR // YARD LEAD",
            text: "Careful with those flared stacking feet, {{teamName}}. Next we have to haul the long narrow bar-rack across the fabrication floor without clipping the chalk line.",
          },
        ],
        reward: {
          id: "stillage-reward-1",
          actNumber: 1,
          name: "Blue Wire-Mesh Cage",
          code: "STL-01",
          description:
            "Powder-coated cobalt wire-mesh stillage with solid steel deck and flared corner stacking feet.",
          iconKey: "lock",
        },
        nextDoorwayReason:
          "The Long-Rack Spine is staged inside {{nextRoom}} ({{nextCodename}}). Unlock that doorway to clear the path for the structural haul.",
      },
      {
        actNumber: 2,
        actLabel: "ACT II · STRUCTURAL SPINE IN MOTION",
        headline: "Long-Rack Gauntlet Cleared",
        beats: [
          {
            speaker: "CHIEF FABRICATOR // YARD LEAD",
            text: "Sparks were flying, but {{teamName}} threaded the long blue bar-rack stillage straight through {{escapedRoom}} with millimeter precision!",
          },
          {
            speaker: "BAY OPS // FORGE-1",
            text: "Amber beacons are still flashing—now it's time to defy gravity and hoist the four-tier stillage monolith toward the rafters.",
          },
        ],
        reward: {
          id: "stillage-reward-2",
          actNumber: 2,
          name: "Long-Goods Bar Rack",
          code: "STL-02",
          description:
            "Heavy-duty open-post blue steel rack engineered for impossible workshop maneuvers.",
          iconKey: "cog",
        },
        nextDoorwayReason:
          "The four-tier stacking cups are locked in {{nextRoom}} ({{nextCodename}}). Scan the doorway terminal to engage the overhead hoist.",
      },
      {
        actNumber: 3,
        actLabel: "ACT III · THE MONOLITH RISES",
        headline: "Four Tiers Locked",
        beats: [
          {
            speaker: "BAY OPS // FORGE-1",
            text: "THUNDER-CLANG! All four dark-blue tiers in {{escapedRoom}}—drop-front base, twin solid bins, and top mesh cage—just seated into the pyramid stacking cups!",
          },
          {
            speaker: "CHIEF FABRICATOR // YARD LEAD",
            text: "One final convergence left, {{teamName}}. Lower the inverted-pyramid steel hopper funnel before the clock hits midnight!",
          },
        ],
        reward: {
          id: "stillage-reward-3",
          actNumber: 3,
          name: "Four-Tier Steel Monolith",
          code: "STL-03",
          description:
            "Towering four-high stacked stillage column locked solidly into flared pyramid cups.",
          iconKey: "shield",
        },
        nextDoorwayReason:
          "Only {{nextRoom}} ({{nextCodename}}) holds the inverted-pyramid hopper funnel and final bay release. Unlock this last doorway to complete the build.",
      },
      {
        actNumber: 4,
        actLabel: "ACT IV · HOPPER COMPLETE & BAY UNLOCKED",
        headline: "Stillageddon Survived!",
        beats: [
          {
            speaker: "CHIEF FABRICATOR // YARD LEAD",
            text: "The inverted-pyramid hopper funnel just slammed onto the frame in {{escapedRoom}} in a shower of golden sparks! Stacking cups: 100% locked!",
          },
          {
            speaker: "BAY OPS // FORGE-1",
            text: "The heavy bay shutters are rising and New Year's fireworks are lighting up the yard outside! Head to the living-room TV for your final fabricator debrief, {{teamName}}!",
          },
        ],
        reward: {
          id: "stillage-reward-4",
          actNumber: 4,
          name: "The Legendary Blue Hopper",
          code: "STL-26",
          description:
            "The ultimate powder-coated blue steel hopper assembly that unlocked the fabrication bay at midnight.",
          iconKey: "award",
        },
        nextDoorwayReason:
          "Hopper complete and bay unlocked! Head to the living-room TV to see your final Stillageddon ranking.",
        finaleTitle: "Bay Unlocked at Midnight!",
        finaleSummary:
          "{{teamName}} braved red strobes, threaded the long-rack gauntlet, stacked the four-tier monolith, and forged the Legendary Blue Steel Hopper just in time for New Year's fireworks.",
        finaleRankTitle: "Grandmasters of Heavy Steel",
      },
    ],
  },
];

export const STORY_ARCS: Record<StoryArcId, StoryArc> = STORY_ARC_LIST.reduce(
  (acc, arc) => {
    acc[arc.id] = arc;
    return acc;
  },
  {} as Record<StoryArcId, StoryArc>,
);

export function isValidStoryArcId(value: unknown): value is StoryArcId {
  return typeof value === "string" && value in STORY_ARCS;
}

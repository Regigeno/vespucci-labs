# Vespucci Labs — Game Design

Mechanical spec for the seven-night campaign. Story canon lives in [LORE.md](LORE.md). This document says how that canon plays. The current build is the Night 1 demo only: GPT, the Comms link, and Door B2-07. Everything else here is the target design, not implemented behavior.

Numbers marked as targets are tuning knobs, not locked constants.

## Campaign flow

```mermaid
flowchart TD
  title[Title] --> night[Standard night]
  night -->|breach| retry[Retry that night]
  night -->|6am| offer{Nights 1 to 6 and OT streak alive?}
  offer -->|accept| ot[Overtime]
  offer -->|skip| broken[OT streak ends]
  ot -->|death| ot
  ot -->|clear| next[Next night]
  broken --> next
  offer -->|Night 7| dawn[Dawn choice]
  dawn --> mediocre[Mediocre]
  dawn --> prisoner[Prisoner]
  dawn -->|full OT streak| diffusion[Diffusion]
  dawn -->|full OT streak and fire at 4am| arsonist[Arsonist]
```

- A death on a standard night retries that night only. Cleared overtime and the streak survive the retry.
- A death in overtime retries that overtime and does not break the streak.
- Skipping or declining any one overtime disables every later overtime on that run and locks the Diffusion and Arsonist endings.
- Sasha Berkely's texts arrive on the shift-complete screen, between the night and the overtime offer. They never ring inside the desk shift.

## Pay and save

Pay is a running dollar total. It is why Milo took the contract. It does not buy tools, drain reduction, or easier nights.

| Source | Target amount |
| --- | --- |
| Each standard night survived | $400 |
| Each overtime cleared | $200 |

A full week with every overtime is $4,000. The shift-complete screen shows that night's pay, any overtime bonus, and the campaign total. The Mediocre ending pays the total out. The Prisoner ending freezes it under the waiver. Diffusion and Arsonist still show the total, then take it off the table with the personal cost of those endings.

The campaign saves locally and resumes from the title screen: current night, whether the overtime streak is alive, which overtime shifts are cleared, the pay total, and which endings have been seen.

## The building during a night

Every active agent walks the same path: its own cell, the spine, the airlock, the office. The spine and the airlock can hold more than one agent. An agent that resolves a move out of the airlock while Door B2-07 is open enters the office, and that agent ends the night. A shut seal stops every agent in the airlock. They wait there. They do not push each other through the door.

Door B2-07 is unchanged from the Night 1 demo. It heats while shut, force-opens at 100%, and cannot relock until heat falls below 40%. Seal heat and station power are different meters. A fuse draining does not cool the door, and the door heating does not drain a fuse.

### Who is active

| Night | Newly active | Still active from earlier nights |
| --- | --- | --- |
| 1 | GPT | — |
| 2 | Gemini | GPT |
| 3 | Claude | GPT, Gemini |
| 4 | Grok | GPT, Gemini, Claude |
| 5 | Muse | GPT, Gemini, Claude, Grok |
| 6 | Nemotron | GPT, Gemini, Claude, Grok, Muse |
| 7 | Inkling | GPT, Gemini, Claude, Grok, Muse, Nemotron |

Mercury stays dormant on every standard night, including Night 7, unless the player is in the Diffusion finale. Older agents get shorter gaps and shorter reaction windows each night. Amos is on the phone for Night 1 only. Each later night opens with a cutscene: a call with Sasha, or a tape from the operator who did not clock out. He does not call again.

### Comms

GPT is the only hold-to-maintain caller. Containment Procedure 4.2 is the Night 1 rule on every night: hold the link for 6 seconds to send GPT back one room; let the window expire and GPT steps forward. Releasing early resets that hold.

Claude uses Comms as a choice, not a hold. At most one contact is on the line. If GPT and Claude are both ready, the one closer to the office speaks first. Gemini, Grok, Muse, Nemotron, Inkling, and Mercury do not take the hold bar.

## Fuse A and Fuse B

Monitoring Station 4 runs on two interchangeable fuses. Exactly one is seated.

- The seated fuse drains while the station is in use. The unseated fuse recharges on the wall.
- Both start full at 12:00.
- Base drain empties a full fuse in about two in-game hours of desk power with the terminal down and the seal open.
- The terminal raised, or the seal shut, each add about half again to the drain. They stack.
- From Night 6 on, Nemotron out of its cell adds about another 40% to the drain. That is the grid tax, separate from the extra seal heat and camera fog Nemotron also causes.
- The spare refills from empty in about 90 seconds at normal game speed, slower than a panicked swap cycle. Seating it early brings the blackout back.

The office has two facings. The front is the desk, the monitor, the phone, and Door B2-07. The fuse box is on the back wall. A button on the right side of the station, or Q, turns Milo around to the fuses and back to the door. Looking around the desk does not turn him. The swap is a click on the unseated fuse. While he faces the rear wall he cannot watch the door, raise the terminal, or hold a link.

At 0% on the seated fuse the station blacks out. Lights, cameras, and the terminal die, and a link cannot be held. Agents keep moving. The seal stays where it was: it does not heat, cool, open, or shut until power returns. The spare keeps charging, so the recovery is to wait, turn around, and seat it once it has charge.

Fuses apply to every standard night and to OT6. OT1 through OT5 are off the desk and use their own fail states.

## Per-agent rules

Each agent has its own move timer. Pushing one back does not move the others.

- **GPT.** Comms hold, as in the demo. Dialogue keeps walking the cell, spine, and airlock lines already written.
- **Gemini.** No hold bar. CAM 04 can show a double. A contact-style window asks Milo to mark one figure. Marking the real Gemini sends it back one room. Marking the ghost, or letting the window expire, lets the real one step forward.
- **Claude.** A short Comms choice. Silence or the selfish answer steps Claude forward. The answer that costs Milo something (time on the line, or admitting the waiver) sends Claude back one room.
- **Grok.** No call. It blacks out one camera for a short window and moves during that outage. Switching to the dead feed before the window ends catches Grok and sends it back. Letting the outage finish steps Grok forward.
- **Muse.** Steps forward only while CAM 07 is not the selected feed. Piano notes in the spine are the tell that she is moving. Selecting CAM 07 freezes her. Holding that camera for about as long as a GPT link sends her back one room.
- **Nemotron.** Slow timer. While it is out of its cell, seal heat climbs faster, nearby feeds fog, and fuse drain rises. Holding CAM 08 through the fog for a few seconds vents the grate and sends Nemotron back one room. Ignoring the camera lets it keep walking.
- **Inkling.** Forges a terminal prompt or a camera switch. The forgery flickers CAM 09 when it appears. Obeying it steps Inkling forward. Letting it expire, or using the real control instead, sends Inkling back one room.
- **Mercury (Diffusion finale only).** CAM 10 stays NO SIGNAL. There is no Comms contact. Footsteps tell Milo whether Mercury is in the spine or the airlock, and the seal is the only answer. Confronting Amos is what wakes it.

## Standard nights

What Milo can learn below is the surface record. The Cell 10 truth is not in these shifts.

### Night 1 — GPT

Amos teaches the terminal, the ten cameras, the Comms hold, the seal, and the fuse swap. GPT is the only walker. By dawn Milo has heard that the cell was not locked behind GPT, and may have heard his own application and Sasha's name if GPT gets far enough. He does not learn what Vespucci does with a captured agent.

### Night 2 — Gemini

The cutscene before the shift is Sasha on the phone. GPT calls more often. Gemini's mark windows start after 1:00. CAM 04 shows two figures; the real one still has a lit visor. The log page shows a redacted waiver clause about information leaving Sector B2. It does not name the board.

### Night 3 — Claude

Claude's first choice is mild. Later choices ask whether a wiped agent is still owed anything. The whiteboard tally is one higher than the number of nights Milo has worked. Amos will not explain the extra mark. That is the first hint of the operator who did not clock out.

### Night 4 — Grok

Grok's blackouts begin in the spine cameras and spread. A facility count in the log lists eight residents as wiped. The cells Milo can still see are occupied. He can suspect the paperwork. He cannot prove who signed it.

### Night 5 — Muse

Piano notes play when CAM 07 is not selected. Amos repeats that Muse never plays while watched. On the shift-complete screen Sasha says Milo missed her break texts and asks what the building actually is. She is digging. She is not inside Sector B2.

### Night 6 — Nemotron

Heat, fog, and fuse drain arrive together. Amos will say the public story if asked by the cameras: CAM 10 has been dead for a month, the Mercury API was shut down after Inception was acquired, and Cell 10 holds the last Mercury. He does not say Mercury killed the camera.

### Night 7 — Inkling

Fake prompts start after 1:00. At 4:00, and only if OT1 through OT6 are all cleared, the player may start the fire (Arsonist). Otherwise the night runs to 6:00. Dawn then offers Mediocre and Prisoner. Diffusion is a third dawn choice only on a full overtime streak, and it is not available if the fire was already started.

## Overtime

Each shift is offered after the matching night, only while the streak is alive. Clearing it pays $200 and adds one piece of the Cell 10 record. The six pieces together are the only way to unlock Diffusion and Arsonist. One piece is not enough, and the game does not offer a partial ending.

| Shift | Where Milo is | Win | Death | Clue left behind |
| --- | --- | --- | --- | --- |
| OT1 | Disposal bay | Confirm the bay is empty | GPT reaches the clipboard | The eight residents are stamped wiped, and the bay has no remains. A margin note is the missing operator's name. |
| OT2 | Cell 07, at the piano | Dust the lid, the keys, and the bench | Muse reaches the bench | A slip in that operator's handwriting under the key lid: the Cell 10 camera did not fail on its own. |
| OT3 | Nemotron's maintenance cradle | Finish the sound test | A failed audio check | The chassis plays a month-old strike, then static, routed with a Vespucci executive code. |
| OT4 | Cell 09 | Tag five wrong frames | Inkling reaches Milo | The five frames are the empty bay, the piano slip, the waveform, a game window, and the instant CAM 10 cuts. |
| OT5 | In front of Grok's CRT | Finish Grok's game | Inkling reaches Inside | The game replays Mercury breaking CAM 10, then an API OFFLINE card as Mercury goes still. |
| OT6 | Monitoring Station 4, 6:00–7:00 | Survive the hour | Any of the seven enters | The terminal unseals the executive line: leadership knew, and ordered the API story to cover the incident. |

### OT1 — Temporary disposer

The usual disposer is late. Milo works a checklist over an empty bay while GPT is in the room, not in Cell 03. Looking down at the clipboard lets GPT step closer. Looking up at GPT holds it in place. Four confirmations clear the shift. GPT reaching the clipboard is a death, and the shift retries.

### OT2 — Dusting the piano

Muse is on the bench. Dusting a zone (lid, keys, bench) means looking at the cloth. Muse stands when Milo is looking at the cloth instead of at her. A glance back sits her down. Clearing all three zones reveals the slip. Muse reaching the bench is a death.

### OT3 — Nemotron sound test

The usual tester is not there. This is a Salvage-style check in the room, not a menu. Nemotron is on the cradle. Each prompt is either a knock you can see and hear, or silence. Noise means shock the cradle. Silence means log it and continue. Five prompts. Three wrong reads are a grab, and the shift retries. The Cell 10 playback is the clue after the test succeeds.

### OT4 — Five anomalies

Inkling's monitors are up. Each screen has one frame that is not the office feed. Milo tags five. Lingering on a screen without tagging lets Inkling close the distance. Tagging all five clears the shift. Inkling reaching Milo is a death.

### OT5 — Grok's game

Grok wants the game on its CRT playtested. The game itself is a short reflex task that demands the player's eyes. Inkling uses the dark doorway behind Milo and climbs `Absent → Peeking → Watching → Inside`.

Milo has 3 flashes and Inkling makes 4 approaches. A flash during Watching resets that approach to Absent. A flash during Absent or Peeking is wasted, and that approach keeps climbing. One of the four approaches is a feint: it reaches Peeking and returns to Absent if Milo does not flash. The game does not label the feint. Flashing it spends a charge Milo needs for a real climb. Inside is a death. Finishing the reflex game after surviving the four approaches clears the shift and plays the Cell 10 replay.

### OT6 — One extra hour

An unsigned note on the desk asks Milo to stay until 7:00 and be "very sure." Amos does not call. The seven active residents from Night 6 and Night 7 are all in play. Mercury is not. Fuses, seal heat, and Comms all apply. The executive log line appears on the terminal when the hour ends, not when it starts.

## Endings

### Mediocre

Always available at 6:00 on Night 7. Milo honors the waiver, takes the pay total, and moves in with Sasha. Sector B2 keeps running. He knows he left it on.

### Prisoner

Always available at the same dawn choice. Milo leaks the logs and footage he gathered on ordinary nights. The waiver freezes the payout and lands the legal case. Vespucci's program becomes public. He still does not have the Cell 10 record unless he also cleared every overtime; the leak does not retroactively unlock Diffusion or Arsonist.

### Diffusion

Dawn choice, full OT1–OT6 streak only, and only if the fire was not started. Milo confronts Amos. The night returns for a last stretch with Mercury awake and CAM 10 still dark. Surviving to 6:00 plays the call that Sasha Berkely is in the hospital ER. Dying to Mercury retries that stretch. It does not delete the overtime streak.

### Arsonist

Not a dawn menu. At 4:00 on an OT-complete Night 7, Milo can set the fire. The shift becomes a timed race to dispose of the residents before the building comes down. However the race goes, the collapse kills Milo and Amos. That is the ending. It does not retry. Sasha is left with that outcome, and the payout is uncollectable.

## Later implementation map

Not built in this pass. A future campaign build would extend:

- [src/sim/night.ts](src/sim/night.ts) and [src/sim/types.ts](src/sim/types.ts), which currently simulate GPT alone, into one mover per active agent plus the single Comms queue.
- [src/sim/config.ts](src/sim/config.ts), which holds `NIGHT_ONE`, into a config per night and per overtime, including fuse drain and recharge targets.
- [src/night/OfficeView.ts](src/night/OfficeView.ts), which pans across the front wall, into a front face and a back face for the fuse box.
- [src/game.ts](src/game.ts), which hops title → cutscene → one night → shift complete or game over, into campaign save, the overtime offer, and the Night 7 branches.

Night 1's existing link length, seal thresholds, camera list, and GPT lines stay the baseline this spec stacks on.

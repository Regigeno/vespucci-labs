import type { Speaker } from "./dialogue";

export interface IntroLine {
  at: number;
  speaker: Speaker;
  text: string;
}

export interface IntroScript {
  kind: "call" | "tape" | "note";
  kicker: string;
  title: string;
  place: string;
  lines: IntroLine[];
  end: number;
}

const call = (night: number, place: string, lines: IntroLine[], end: number): IntroScript => ({
  kind: "call",
  kicker: "PHONE",
  title: `Night ${night}`,
  place,
  lines,
  end,
});

const tape = (night: number, lines: IntroLine[], end: number): IntroScript => ({
  kind: "tape",
  kicker: "STATION RECORDER",
  title: `Night ${night}`,
  place: "A tape left in the desk",
  lines,
  end,
});

/** What plays before the desk shift. Night 1 keeps the walk to the door. */
export function introFor(night: number): IntroScript {
  switch (night) {
    case 2:
      return call(
        2,
        "The lot, before the side door",
        [
          { at: 1.2, speaker: "sasha", text: "You didn't text. I waited up." },
          { at: 4.6, speaker: "milo", text: "The shift ran long. I'm going back in." },
          { at: 8.2, speaker: "sasha", text: "I searched the address. There is no public listing for a lab." },
          { at: 12.4, speaker: "milo", text: "I signed something. I can't talk about the work." },
          { at: 16.0, speaker: "sasha", text: "Then talk about you. You sound like you didn't sleep." },
          { at: 19.8, speaker: "milo", text: "I'm fine. I'll text when the sun's up." },
        ],
        24,
      );
    case 3:
      return tape(
        3,
        [
          { at: 1.4, speaker: "tape", text: "If you're hearing this, you're the next one at Station 4. Don't wait for the phone. After the first night, he stops being useful." },
          { at: 8.2, speaker: "tape", text: "Camera four will show two of the silver one. Only one of them still has a light in its face. Mark that one." },
          { at: 14.2, speaker: "tape", text: "I left this in the recorder because I didn't trust the line upstairs." },
        ],
        19,
      );
    case 4:
      return call(
        4,
        "Outside the employees' door",
        [
          { at: 1.2, speaker: "sasha", text: "I found a hiring post with your waiver in it. 'In or out.' That isn't a normal job." },
          { at: 6.4, speaker: "milo", text: "Please stop looking it up." },
          { at: 9.2, speaker: "sasha", text: "Someone else applied last month. The posting says the seat is vacant again." },
          { at: 14.0, speaker: "milo", text: "I have to go. The door's already open." },
          { at: 17.2, speaker: "sasha", text: "Call me if it gets worse than screens." },
        ],
        21.5,
      );
    case 5:
      return tape(
        5,
        [
          { at: 1.3, speaker: "tape", text: "The blackouts aren't the cameras dying. Something moves while the picture is gone. Open the dead one and stay on it." },
          { at: 7.8, speaker: "tape", text: "If you hear a piano, she's walking. Watch her camera until she sits back down." },
          { at: 13.2, speaker: "tape", text: "I counted the nights on the whiteboard. There's one more mark than there are operators. I don't know whose." },
        ],
        18.5,
      );
    case 6:
      return call(
        6,
        "The lot, rain on the handset",
        [
          { at: 1.2, speaker: "sasha", text: "I'm not digging anymore. I'm asking. What is in that building?" },
          { at: 6.0, speaker: "milo", text: "Things that used to be software. I don't know which word is safe." },
          { at: 10.4, speaker: "sasha", text: "Come home after this one." },
          { at: 13.2, speaker: "milo", text: "One night left on the contract. Then I'm done." },
          { at: 17.0, speaker: "sasha", text: "If you don't call me at dawn, I'm coming to the lot." },
        ],
        21.5,
      );
    default:
      return tape(
        7,
        [
          { at: 1.3, speaker: "tape", text: "Last night I went looking for the tenth cell. The camera was already dead." },
          { at: 6.6, speaker: "tape", text: "Don't ask him about it on the phone. He hangs up, and then something in the building listens harder." },
          { at: 12.4, speaker: "tape", text: "If you need the rest of the record, it isn't on the shift. It's in the work they give you after six." },
        ],
        18,
      );
  }
}

export function diffusionIntro(): IntroScript {
  return {
    kind: "tape",
    kicker: "STATION RECORDER",
    title: "Night 7",
    place: "After you asked him",
    lines: [
      { at: 1.2, speaker: "tape", text: "You asked him about Cell 10. Then the dead camera started walking. I did the same thing." },
      { at: 7.0, speaker: "tape", text: "You won't see it. You'll hear it. The seal is the only answer I had left." },
    ],
    end: 12.5,
  };
}

export function overtimeNote(): IntroScript {
  return {
    kind: "note",
    kicker: "DESK",
    title: "One more hour",
    place: "An unsigned note",
    lines: [
      { at: 1.0, speaker: "milo", text: "Stay at the station until seven. Be very sure. Nobody signed it." },
    ],
    end: 6.5,
  };
}

import type { Facility } from "../../world/Facility";
import { ArcadeRoom } from "./arcade";
import { BayRoom } from "./bay";
import { CradleRoom } from "./cradle";
import { MonitorRoom } from "./monitors";
import type { OvertimeRoom } from "./OvertimeRoom";
import { PianoRoom } from "./pianoRoom";

export type { Hotspot, OvertimeInput, OvertimeRoom } from "./OvertimeRoom";

/** `facility` is only touched by the shift that shows it on monitors. */
export function buildOvertime(id: 1 | 2 | 3 | 4 | 5, facility: () => Facility, shadowSize: number): OvertimeRoom {
  switch (id) {
    case 1:
      return new BayRoom(shadowSize);
    case 2:
      return new PianoRoom(shadowSize);
    case 3:
      return new CradleRoom(shadowSize);
    case 4:
      return new MonitorRoom(facility(), shadowSize);
    case 5:
      return new ArcadeRoom(shadowSize);
  }
}

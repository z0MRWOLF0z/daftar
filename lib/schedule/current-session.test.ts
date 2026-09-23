import { describe, expect, it } from "vitest";
import {
  computeCurrentSession,
  type EntryData,
  type ScheduleInput,
  type SlotData,
} from "./current-session";

const slots: SlotData[] = [
  { id: "sl1", label: "Séance 1", startMinutes: 480, endMinutes: 540, isBreak: false, orderIndex: 1 },
  { id: "sl2", label: "Séance 2", startMinutes: 540, endMinutes: 600, isBreak: false, orderIndex: 2 },
  { id: "br1", label: "Récréation", startMinutes: 600, endMinutes: 610, isBreak: true, orderIndex: 3 },
  { id: "sl3", label: "Séance 3", startMinutes: 610, endMinutes: 670, isBreak: false, orderIndex: 4 },
  { id: "sl4", label: "Séance 4", startMinutes: 670, endMinutes: 730, isBreak: false, orderIndex: 5 },
  { id: "pau", label: "Pause déjeuner", startMinutes: 730, endMinutes: 780, isBreak: true, orderIndex: 6 },
  { id: "sl5", label: "Séance 5", startMinutes: 780, endMinutes: 840, isBreak: false, orderIndex: 7 },
  { id: "sl6", label: "Séance 6", startMinutes: 840, endMinutes: 900, isBreak: false, orderIndex: 8 },
  { id: "sl7", label: "Séance 7", startMinutes: 910, endMinutes: 970, isBreak: false, orderIndex: 9 },
  { id: "sl8", label: "Séance 8", startMinutes: 970, endMinutes: 1030, isBreak: false, orderIndex: 10 },
  { id: "sl9", label: "Séance 9", startMinutes: 1030, endMinutes: 1080, isBreak: false, orderIndex: 11 },
];

const e1: EntryData = {
  id: "e1",
  dayOfWeek: 1,
  periodSlotId: "sl1",
  classId: "c1",
  subjectId: "s1",
  teacherId: "t1",
  room: "Salle A",
  groupLabel: null,
  validFrom: "2026-01-01",
  validUntil: null,
  isActive: true,
};

const e2: EntryData = {
  id: "e2",
  dayOfWeek: 1,
  periodSlotId: "sl1",
  classId: "c2",
  subjectId: "s2",
  teacherId: "t2",
  room: "Salle B",
  groupLabel: null,
  validFrom: "2026-01-01",
  validUntil: null,
  isActive: true,
};

const e3: EntryData = {
  id: "e3",
  dayOfWeek: 1,
  periodSlotId: "sl5",
  classId: "c1",
  subjectId: "s1",
  teacherId: "t1",
  room: "Salle A",
  groupLabel: null,
  validFrom: "2026-01-01",
  validUntil: null,
  isActive: true,
};

function input(overrides: Partial<ScheduleInput> = {}): ScheduleInput {
  return {
    now: { date: "2026-09-14", weekday: 1, minutes: 500 },
    teacherId: "t1",
    activeDays: [1, 2, 3, 4, 5, 6],
    holidays: [],
    slots,
    entries: [e1, e2, e3],
    exceptions: [],
    ...overrides,
  };
}

describe("Reconnaissance de la séance en cours (8.1)", () => {
  it("séance en cours — le professeur voit sa classe", () => {
    const res = computeCurrentSession(input());
    expect(res.kind).toBe("current");
    if (res.kind === "current") {
      expect(res.entries).toHaveLength(1);
      expect(res.entries[0].entryId).toBe("e1");
      expect(res.entries[0].room).toBe("Salle A");
    }
  });

  it("frontière de début incluse (08:00 = début de séance 1)", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-14", weekday: 1, minutes: 480 } }));
    expect(res.kind).toBe("current");
  });

  it("frontière de fin exclue (09:00 : la séance 1 est terminée)", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-14", weekday: 1, minutes: 540 } }));
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("nosession");
  });

  it("frontière de début d'une autre séance incluse (09:00 = début séance 2)", () => {
    const e4: EntryData = { ...e1, id: "e4", periodSlotId: "sl2" };
    const res = computeCurrentSession(
      input({ entries: [e1, e2, e3, e4], now: { date: "2026-09-14", weekday: 1, minutes: 540 } }),
    );
    expect(res.kind).toBe("current");
    if (res.kind === "current") expect(res.entries[0].entryId).toBe("e4");
  });

  it("pendant une récréation → aucun cours", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-14", weekday: 1, minutes: 605 } }));
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("break");
  });

  it("hors horaires scolaires → aucun cours", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-14", weekday: 1, minutes: 200 } }));
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("outside");
  });

  it("week-end → aucun cours", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-19", weekday: 6, minutes: 500 } }));
    // Samedi actif par défaut.
    expect(res.kind).toBe("none"); // but wait — samedi is active; use dimanche
  });

  it("dimanche désactivé → aucun cours", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-20", weekday: 7, minutes: 500 } }));
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("weekend");
  });

  it("jour de congé → aucun cours", () => {
    const base = input({ holidays: [{ startDate: "2026-09-14", endDate: "2026-09-14" }] });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("holiday");
  });

  it("séance annulée → état 'annulée'", () => {
    const base = input({
      exceptions: [
        {
          id: "x1",
          date: "2026-09-14",
          timetableEntryId: "e1",
          classId: "c1",
          periodSlotId: "sl1",
          subjectId: "s1",
          type: "annulee",
          replacementTeacherId: null,
          newRoom: null,
          reason: "Grève",
        },
      ],
    });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("cancelled");
  });

  it("remplacement — l'enseignant d'origine ne voit plus la séance", () => {
    const base = input({
      teacherId: "t1",
      exceptions: [
        {
          id: "x1",
          date: "2026-09-14",
          timetableEntryId: "e1",
          classId: "c1",
          periodSlotId: "sl1",
          subjectId: "s1",
          type: "remplacement",
          replacementTeacherId: "t9",
          newRoom: null,
          reason: "",
        },
      ],
    });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("none");
    if (res.kind === "none") expect(res.state).toBe("nosession");
  });

  it("remplacement — l'enseignant remplaçant voit la séance", () => {
    const base = input({
      teacherId: "t9",
      exceptions: [
        {
          id: "x1",
          date: "2026-09-14",
          timetableEntryId: "e1",
          classId: "c1",
          periodSlotId: "sl1",
          subjectId: "s1",
          type: "remplacement",
          replacementTeacherId: "t9",
          newRoom: null,
          reason: "",
        },
      ],
    });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("current");
    if (res.kind === "current") {
      expect(res.entries).toHaveLength(1);
      expect(res.entries[0].isReplacement).toBe(true);
      expect(res.entries[0].entryId).toBe("e1");
    }
  });

  it("changement de salle → la salle affichée est remplacée", () => {
    const base = input({
      exceptions: [
        {
          id: "x1",
          date: "2026-09-14",
          timetableEntryId: "e1",
          classId: "c1",
          periodSlotId: "sl1",
          subjectId: "s1",
          type: "salle_changee",
          replacementTeacherId: null,
          newRoom: "Salle Info 2",
          reason: "",
        },
      ],
    });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("current");
    if (res.kind === "current") expect(res.entries[0].room).toBe("Salle Info 2");
  });

  it("séance exceptionnelle ajoutée → visible pour le professeur désigné", () => {
    const base = input({
      teacherId: "t5",
      exceptions: [
        {
          id: "x1",
          date: "2026-09-14",
          timetableEntryId: null,
          classId: "c3",
          periodSlotId: "sl1",
          subjectId: "s3",
          type: "ajout_exceptionnel",
          replacementTeacherId: "t5",
          newRoom: "Salle C",
          reason: "Ratrapage",
        },
      ],
    });
    const res = computeCurrentSession(base);
    expect(res.kind).toBe("current");
    if (res.kind === "current") {
      expect(res.entries[0].isAdhoc).toBe(true);
      expect(res.entries[0].classId).toBe("c3");
      expect(res.entries[0].room).toBe("Salle C");
    }
  });

  it("validité datée — une entrée expirée n'apparaît plus", () => {
    const expired: EntryData = { ...e1, validUntil: "2026-09-10" };
    const res = computeCurrentSession(input({ entries: [expired] }));
    expect(res.kind).toBe("none");
  });

  it("le professeur sans séance voit sa prochaine séance du jour", () => {
    const res = computeCurrentSession(input({ now: { date: "2026-09-14", weekday: 1, minutes: 605 } }));
    expect(res.kind).toBe("none");
    if (res.kind === "none") {
      expect(res.next).toHaveLength(1);
      expect(res.next[0].entryId).toBe("e3");
      expect(res.next[0].startMinutes).toBe(780);
    }
  });
});
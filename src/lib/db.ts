import { openDB, type IDBPDatabase } from "idb";
import type {
  Profile,
  AttemptRecord,
  InProgressExam,
  WeaknessRecord,
} from "./types";

const DB_NAME = "pmp-quiz";
const DB_VERSION = 1;

interface PmpQuizDB {
  profiles: {
    key: number;
    value: Profile;
    indexes: { "by-name": string };
  };
  attempts: {
    key: number;
    value: AttemptRecord;
    indexes: { "by-profile": number; "by-profile-mode": [number, string] };
  };
  inProgress: {
    key: string;
    value: InProgressExam;
    indexes: { "by-profile": number };
  };
  weaknesses: {
    key: number;
    value: WeaknessRecord;
    indexes: {
      "by-profile": number;
      "by-composite": [number, string, string, string, string, string];
    };
  };
  settings: {
    key: string;
    value: { key: string; value: string };
  };
}

let dbPromise: Promise<IDBPDatabase<PmpQuizDB>> | null = null;

function getDb(): Promise<IDBPDatabase<PmpQuizDB>> {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser");
  }
  if (!dbPromise) {
    dbPromise = openDB<PmpQuizDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Profiles store
        const profileStore = db.createObjectStore("profiles", {
          keyPath: "id",
          autoIncrement: true,
        });
        profileStore.createIndex("by-name", "name", { unique: true });

        // Attempts store
        const attemptStore = db.createObjectStore("attempts", {
          keyPath: "id",
          autoIncrement: true,
        });
        attemptStore.createIndex("by-profile", "profileId");
        attemptStore.createIndex("by-profile-mode", ["profileId", "mode"]);

        // In-progress exams store
        const inProgressStore = db.createObjectStore("inProgress", {
          keyPath: "key",
        });
        inProgressStore.createIndex("by-profile", "profileId");

        // Weakness tracking store
        const weaknessStore = db.createObjectStore("weaknesses", {
          keyPath: "id",
          autoIncrement: true,
        });
        weaknessStore.createIndex("by-profile", "profileId");
        weaknessStore.createIndex("by-composite", [
          "profileId",
          "chapterSlug",
          "domain",
          "focusArea",
          "questionType",
          "approach",
        ]);

        // Settings store
        db.createObjectStore("settings", { keyPath: "key" });
      },
    });
  }
  return dbPromise;
}

// ============================================================
// PROFILES
// ============================================================
export async function createProfile(name: string): Promise<Profile> {
  const db = await getDb();
  const profile: Profile = { name, createdAt: new Date().toISOString() };
  const id = await db.add("profiles", profile);
  return { ...profile, id: id as number };
}

export async function getAllProfiles(): Promise<Profile[]> {
  const db = await getDb();
  return db.getAll("profiles");
}

export async function getProfile(id: number): Promise<Profile | undefined> {
  const db = await getDb();
  return db.get("profiles", id);
}

export async function deleteProfile(id: number): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["profiles", "attempts", "inProgress", "weaknesses"],
    "readwrite"
  );

  // Delete all associated data
  const attemptIdx = tx.objectStore("attempts").index("by-profile");
  let attemptCursor = await attemptIdx.openCursor(IDBKeyRange.only(id));
  while (attemptCursor) {
    await attemptCursor.delete();
    attemptCursor = await attemptCursor.continue();
  }

  const ipIdx = tx.objectStore("inProgress").index("by-profile");
  let ipCursor = await ipIdx.openCursor(IDBKeyRange.only(id));
  while (ipCursor) {
    await ipCursor.delete();
    ipCursor = await ipCursor.continue();
  }

  const wIdx = tx.objectStore("weaknesses").index("by-profile");
  let wCursor = await wIdx.openCursor(IDBKeyRange.only(id));
  while (wCursor) {
    await wCursor.delete();
    wCursor = await wCursor.continue();
  }

  await tx.objectStore("profiles").delete(id);
  await tx.done;
}

// ============================================================
// ATTEMPTS
// ============================================================
export async function saveAttempt(attempt: AttemptRecord): Promise<number> {
  const db = await getDb();
  const id = await db.add("attempts", attempt);
  return id as number;
}

export async function getAttempts(profileId: number): Promise<AttemptRecord[]> {
  const db = await getDb();
  const results = await db.getAllFromIndex("attempts", "by-profile", profileId);
  return results.sort(
    (a, b) =>
      new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
}

export async function getAttempt(
  id: number
): Promise<AttemptRecord | undefined> {
  const db = await getDb();
  return db.get("attempts", id);
}

export async function getRecentAttempts(
  profileId: number,
  count: number
): Promise<AttemptRecord[]> {
  const all = await getAttempts(profileId);
  return all.slice(0, count);
}

// ============================================================
// IN-PROGRESS EXAMS
// ============================================================
function makeInProgressKey(
  profileId: number,
  mode: string,
  chapterSlug?: string
): string {
  return `${profileId}-${mode}-${chapterSlug || "all"}`;
}

export async function saveInProgressExam(
  exam: InProgressExam
): Promise<void> {
  const db = await getDb();
  exam.key = makeInProgressKey(exam.profileId, exam.mode, exam.chapterSlug);
  await db.put("inProgress", exam);
}

export async function getInProgressExam(
  profileId: number,
  mode: string,
  chapterSlug?: string
): Promise<InProgressExam | undefined> {
  const db = await getDb();
  const key = makeInProgressKey(profileId, mode, chapterSlug);
  return db.get("inProgress", key);
}

export async function getAllInProgressExams(
  profileId: number
): Promise<InProgressExam[]> {
  const db = await getDb();
  return db.getAllFromIndex("inProgress", "by-profile", profileId);
}

export async function deleteInProgressExam(
  profileId: number,
  mode: string,
  chapterSlug?: string
): Promise<void> {
  const db = await getDb();
  const key = makeInProgressKey(profileId, mode, chapterSlug);
  await db.delete("inProgress", key);
}

// ============================================================
// WEAKNESS TRACKING
// ============================================================
export async function getOrCreateWeakness(
  profileId: number,
  chapterSlug: string,
  domain: string,
  focusArea: string,
  questionType: string,
  approach: string
): Promise<WeaknessRecord> {
  const db = await getDb();
  const idx = db
    .transaction("weaknesses")
    .objectStore("weaknesses")
    .index("by-composite");
  const existing = await idx.get([
    profileId,
    chapterSlug,
    domain,
    focusArea,
    questionType,
    approach,
  ]);

  if (existing) return existing;

  const record: WeaknessRecord = {
    profileId,
    chapterSlug,
    domain,
    focusArea,
    questionType,
    approach,
    totalSeen: 0,
    totalCorrect: 0,
    accuracyPct: 0,
    streakWrong: 0,
    overconfidence: 0,
    avgTimeSpentSec: 0,
    lastAnsweredAt: new Date().toISOString(),
  };

  const id = await db.add("weaknesses", record);
  return { ...record, id: id as number };
}

export async function updateWeakness(
  record: WeaknessRecord
): Promise<void> {
  const db = await getDb();
  await db.put("weaknesses", record);
}

export async function getWeaknesses(
  profileId: number
): Promise<WeaknessRecord[]> {
  const db = await getDb();
  return db.getAllFromIndex("weaknesses", "by-profile", profileId);
}

// ============================================================
// SETTINGS
// ============================================================
export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put("settings", { key, value });
}

export async function getSetting(key: string): Promise<string | undefined> {
  const db = await getDb();
  const result = await db.get("settings", key);
  return result?.value;
}

// ============================================================
// EXPORT / IMPORT
// ============================================================
export async function exportAllData(): Promise<string> {
  const db = await getDb();
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles: await db.getAll("profiles"),
    attempts: await db.getAll("attempts"),
    inProgress: await db.getAll("inProgress"),
    weaknesses: await db.getAll("weaknesses"),
    settings: await db.getAll("settings"),
  };
  return JSON.stringify(data, null, 2);
}

export async function importAllData(jsonString: string): Promise<void> {
  const data = JSON.parse(jsonString);
  if (data.version !== 1) {
    throw new Error(`Unsupported export version: ${data.version}`);
  }

  const db = await getDb();
  const tx = db.transaction(
    ["profiles", "attempts", "inProgress", "weaknesses", "settings"],
    "readwrite"
  );

  // Clear all stores
  await tx.objectStore("profiles").clear();
  await tx.objectStore("attempts").clear();
  await tx.objectStore("inProgress").clear();
  await tx.objectStore("weaknesses").clear();
  await tx.objectStore("settings").clear();

  // Import all data
  for (const p of data.profiles) await tx.objectStore("profiles").add(p);
  for (const a of data.attempts) await tx.objectStore("attempts").add(a);
  for (const ip of data.inProgress) await tx.objectStore("inProgress").add(ip);
  for (const w of data.weaknesses) await tx.objectStore("weaknesses").add(w);
  for (const s of data.settings) await tx.objectStore("settings").add(s);

  await tx.done;
}

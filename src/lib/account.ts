import "server-only";
import { supabaseAdmin } from "./supabase-admin";
import type { SessionUser } from "./session";
import type { Level, Topic } from "./types";
import { TOPICS } from "./types";

// Account data, read and written by the server on behalf of the signed-in user.
// The browser never talks to the database directly: every call here is scoped to the
// user id taken from the session cookie.

export interface ProfileRow {
  id: string;
  name: string | null;
  college: string | null;
  topics: Topic[];
  level: Level;
  streak: number;
  last_active_day: string | null;
  created_at: string;
}

const db = () => {
  const sb = supabaseAdmin();
  if (!sb) throw new Error("database is not configured");
  return sb;
};

/** Creates the user on first sign-in. Returns the profile and whether it was just created. */
export async function ensureUser(u: SessionUser): Promise<{ profile: ProfileRow; isNew: boolean }> {
  const sb = db();
  const existing = await sb.from("users").select("*").eq("id", u.id).maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) return { profile: existing.data as ProfileRow, isNew: false };

  // The schema ties users.id to Supabase's internal auth.users table, so register the id
  // there first. It is only an identity row: no password, and nobody signs in through it.
  const reg = await sb.auth.admin.createUser({ id: u.id, email: u.email, email_confirm: true, user_metadata: { provider: "google-direct" } });
  if (reg.error && !/already|registered|exists|duplicate/i.test(reg.error.message)) throw new Error(reg.error.message);

  const created = await sb.from("users").insert({ id: u.id, name: u.name }).select().single();
  if (created.error) throw new Error(created.error.message);
  return { profile: created.data as ProfileRow, isNew: true };
}

export async function getAccount(userId: string) {
  const sb = db();
  const [profile, saves, reads] = await Promise.all([
    sb.from("users").select("*").eq("id", userId).maybeSingle(),
    sb.from("saves").select("paper_id").eq("user_id", userId).order("saved_at", { ascending: false }),
    sb.from("interactions").select("paper_id").eq("user_id", userId).eq("event", "read_summary"),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  return {
    profile: (profile.data as ProfileRow | null) ?? null,
    saved: (saves.data ?? []).map((r) => r.paper_id as string),
    understood: [...new Set((reads.data ?? []).map((r) => r.paper_id as string))],
  };
}

const TOPIC_IDS = new Set<string>(TOPICS.map((t) => t.id));

/** Validates and applies a profile patch. Unknown fields are ignored. */
export async function updateProfile(userId: string, body: Record<string, unknown>): Promise<ProfileRow> {
  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (body.college === null || typeof body.college === "string") patch.college = (body.college as string | null)?.trim().slice(0, 120) || null;
  if (Array.isArray(body.topics)) patch.topics = [...new Set(body.topics.filter((t): t is string => typeof t === "string" && TOPIC_IDS.has(t)))];
  if (body.level === "beginner" || body.level === "intermediate") patch.level = body.level;
  if (Number.isInteger(body.streak) && (body.streak as number) >= 0 && (body.streak as number) < 100000) patch.streak = body.streak;
  if (body.last_active_day === null || (typeof body.last_active_day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.last_active_day))) patch.last_active_day = body.last_active_day;
  if (!Object.keys(patch).length) throw new Error("nothing to update");
  const { data, error } = await db().from("users").update(patch).eq("id", userId).select().single();
  if (error) throw new Error(error.message);
  return data as ProfileRow;
}

const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length < 200).slice(0, 500) : []);

export async function addSaves(userId: string, paperIds: unknown) {
  const list = ids(paperIds);
  if (!list.length) return;
  const sb = db();
  // Skip ids that aren't real papers instead of failing the whole batch on the foreign key.
  const { data: known } = await sb.from("papers").select("id").in("id", list);
  const rows = (known ?? []).map((p) => ({ user_id: userId, paper_id: p.id as string }));
  if (!rows.length) return;
  const { error } = await sb.from("saves").upsert(rows, { onConflict: "user_id,paper_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

export async function removeSave(userId: string, paperId: string) {
  const { error } = await db().from("saves").delete().eq("user_id", userId).eq("paper_id", paperId);
  if (error) throw new Error(error.message);
}

export async function addUnderstood(userId: string, paperId: string) {
  const sb = db();
  const seen = await sb.from("interactions").select("id").eq("user_id", userId).eq("paper_id", paperId).eq("event", "read_summary").limit(1);
  if (seen.data?.length) return;
  const { error } = await sb.from("interactions").insert({ user_id: userId, paper_id: paperId, event: "read_summary" });
  if (error) throw new Error(error.message);
}

/** Removes the user; the profile, saves and history cascade in the database. */
export async function deleteUser(userId: string) {
  const sb = db();
  const del = await sb.auth.admin.deleteUser(userId);
  if (del.error && !/not found/i.test(del.error.message)) throw new Error(del.error.message);
  await sb.from("users").delete().eq("id", userId); // no-op when the cascade already removed it
}

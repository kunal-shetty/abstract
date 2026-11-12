// Hooks that lib/auth.ts fills in when Supabase sign-in is configured. Kept in its own
// module so client-store.ts has no dependency on the auth/Supabase code.
interface Remote {
  canSave: () => boolean;
  promptLogin: (reason: string) => void;
  onSave: (paperId: string, saved: boolean) => void;
  onUnderstood: (paperId: string) => void;
  onPrefs: () => void;
}

export const remote: Remote = {
  canSave: () => true,
  promptLogin: () => {},
  onSave: () => {},
  onUnderstood: () => {},
  onPrefs: () => {},
};

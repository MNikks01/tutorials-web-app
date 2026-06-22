import { useState } from "react";
import type { User, UserProfileUpdate } from "../../../shared/types/user";

export interface ProfileEditFormProps {
  user: User;
  apiUrl: string;
  /** Called with the updated user after a successful save. Optional so the
   * component works standalone (e.g. in tests/Storybook) without a parent
   * that tracks state. */
  onSaved?: (user: User) => void;
}

type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "error"; message: string }
  | { status: "success" };

/**
 * Edits a user's `name` and `bio` via PATCH /api/users/:id.
 *
 * Per client/CLAUDE.md: typed props, and explicit loading/error/success
 * states for the async save — this is the "worked feature" referenced in
 * the project README.
 */
export function ProfileEditForm({ user, apiUrl, onSaved }: ProfileEditFormProps) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });

  const update: UserProfileUpdate = { name, bio };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaveState({ status: "saving" });

    try {
      const res = await fetch(`${apiUrl}/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error?.formErrors?.[0] ?? `Save failed: ${res.status}`);
      }

      const data: { user: User } = await res.json();
      setSaveState({ status: "success" });
      onSaved?.(data.user);
    } catch (err) {
      setSaveState({
        status: "error",
        message: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Edit profile">
      <div>
        <label htmlFor="profile-name">Name</label>
        <input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div>
        <label htmlFor="profile-bio">Bio</label>
        <textarea
          id="profile-bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
      </div>

      <button type="submit" disabled={saveState.status === "saving"}>
        {saveState.status === "saving" ? "Saving…" : "Save"}
      </button>

      {saveState.status === "error" && (
        <p role="alert">Error: {saveState.message}</p>
      )}
      {saveState.status === "success" && <p role="status">Saved.</p>}
    </form>
  );
}

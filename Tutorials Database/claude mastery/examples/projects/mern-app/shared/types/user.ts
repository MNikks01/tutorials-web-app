// Shared between client and server — see CLAUDE.md "Conventions":
// "Shared types live in shared/types/ — import from both client and server"

export interface User {
  id: string;
  name: string;
  email: string;
  bio: string;
}

/**
 * Fields a user is allowed to edit via PATCH /api/users/:id.
 * Kept separate from `User` so the API can add server-managed fields
 * (id, email-verified flags, etc.) without widening the editable surface.
 */
export interface UserProfileUpdate {
  name?: string;
  bio?: string;
}

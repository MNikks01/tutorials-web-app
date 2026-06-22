import { useEffect, useState } from "react";
import type { User } from "../../shared/types/user";
import { ProfileEditForm } from "./components/ProfileEditForm";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | { status: "success"; users: User[] };

export default function App() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_URL}/api/users`)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((data: { users: User[] }) => {
        if (cancelled) return;
        if (data.users.length === 0) {
          setState({ status: "empty" });
        } else {
          setState({ status: "success", users: data.users });
          setSelectedId((current) => current ?? data.users[0].id);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setState({ status: "error", message: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") return <p>Loading users…</p>;
  if (state.status === "error") return <p role="alert">Error: {state.message}</p>;
  if (state.status === "empty") return <p>No users found.</p>;

  const selected = state.users.find((u) => u.id === selectedId) ?? state.users[0];

  return (
    <main>
      <h1>MERN App Example</h1>
      <label htmlFor="user-select">User</label>
      <select
        id="user-select"
        value={selected.id}
        onChange={(e) => setSelectedId(e.target.value)}
      >
        {state.users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>

      <ProfileEditForm key={selected.id} user={selected} apiUrl={API_URL} />
    </main>
  );
}

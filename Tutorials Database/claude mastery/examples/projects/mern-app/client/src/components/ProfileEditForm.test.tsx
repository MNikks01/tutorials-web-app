import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ProfileEditForm } from "./ProfileEditForm";
import type { User } from "../../../shared/types/user";

const user: User = {
  id: "1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  bio: "Mathematician.",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProfileEditForm", () => {
  it("renders current name and bio", () => {
    render(<ProfileEditForm user={user} apiUrl="http://api.test" />);
    expect(screen.getByLabelText("Name")).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText("Bio")).toHaveValue("Mathematician.");
  });

  it("shows a success message after saving", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ user: { ...user, name: "Ada K. Lovelace" } }),
      })
    );

    render(<ProfileEditForm user={user} apiUrl="http://api.test" />);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Ada K. Lovelace" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved."));
  });

  it("shows an error message when the save fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: { formErrors: ["Bad request"] } }),
      })
    );

    render(<ProfileEditForm user={user} apiUrl="http://api.test" />);
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Bad request")
    );
  });
});

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import TaskTracker from "./TaskTracker";
import { Task } from "../../components/TaskCard";
import { checkAdminAuthorization } from "../../lib/auth";
import { loadTasks } from "../../lib/taskTrackerController";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/taskTrackerController", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getCurrentUserTeam: vi.fn(async () => "tech"),
  loadTasks: vi.fn(),
}));

const task = (id: string, status: Task["status"], order: number): Task => ({
  id,
  name: `Task ${id}`,
  label: "general",
  assignee: "techexec",
  status,
  description: "",
  team: "tech",
  order,
  archived: false,
  due_date: "2026-12-20",
  comments: [],
});

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(loadTasks).mockResolvedValue([
    task("B", "todo", 1),
    task("A", "todo", 0),
    task("C", "doing", 0),
  ]);
});
afterEach(cleanup);

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/admin/tasks"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/tasks" element={<TaskTracker />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("signed-out people are sent to the login page", async () => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(false);
  renderPage();
  expect(await screen.findByText("Login page")).toBeTruthy();
  expect(loadTasks).not.toHaveBeenCalled();
});

test("the board puts tasks in their column in saved order, and the list view shows the same tasks", async () => {
  renderPage();
  const todo = (await screen.findByRole("heading", { name: "todo" })).parentElement!;
  const names = within(todo)
    .getAllByText(/^Task /)
    .map((el) => el.textContent);
  expect(names).toEqual(["Task A", "Task B"]);

  fireEvent.click(screen.getByRole("button", { name: "List" }));
  for (const name of ["Task A", "Task B", "Task C"]) {
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  }
});

test("a load failure shows a message instead of an empty board", async () => {
  vi.mocked(loadTasks).mockRejectedValue(new Error("500"));
  renderPage();
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load tasks/i);
});

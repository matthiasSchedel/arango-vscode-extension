import { vi } from "vitest";

vi.mock("vscode", async () => {
  const mod = await import("./mocks/vscode");
  return mod;
});

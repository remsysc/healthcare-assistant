import { beforeEach, vi } from "vitest";
import { clearSession, cookieJar } from "./harness";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  }),
}));

beforeEach(() => {
  clearSession();
});

import { describe, it, expect, vi } from "vitest";

// Mock database and redis modules to avoid env validation at import time
vi.mock("../../src/config/database.js", () => ({
  pool: { query: vi.fn() },
}));
vi.mock("../../src/config/redis.js", () => ({
  redis: { get: vi.fn(), set: vi.fn() },
}));

import { hashApiKey } from "../../src/middleware/authenticate.js";

describe("authenticate middleware", () => {
  describe("hashApiKey", () => {
    it("produces a SHA-256 hex hash", () => {
      const hash = hashApiKey("test-key");
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("produces consistent hashes for same input", () => {
      const hash1 = hashApiKey("my-api-key");
      const hash2 = hashApiKey("my-api-key");
      expect(hash1).toBe(hash2);
    });

    it("produces different hashes for different inputs", () => {
      const hash1 = hashApiKey("key-1");
      const hash2 = hashApiKey("key-2");
      expect(hash1).not.toBe(hash2);
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PING_INTERVAL_MS, keepAwakeUrl, startKeepAwake } from "../services/keepAwake.js";

const RENDER = { NODE_ENV: "production", RENDER_EXTERNAL_URL: "https://shop.onrender.com/" };
const okResponse = () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) });

describe("keeping the free Render service awake", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stays inside Render's 15-minute idle limit even if one ping is missed", () => {
    expect(PING_INTERVAL_MS * 2).toBeLessThan(15 * 60 * 1000);
  });

  it("pings a real route, not robots.txt (which Render answers without waking us)", () => {
    expect(keepAwakeUrl(RENDER)).toBe("https://shop.onrender.com/api/health");
  });

  it("stays off outside Render, outside production, and when switched off", () => {
    expect(keepAwakeUrl({ NODE_ENV: "production" })).toBeNull();
    expect(keepAwakeUrl({ ...RENDER, NODE_ENV: "development" })).toBeNull();
    expect(keepAwakeUrl({ ...RENDER, KEEP_AWAKE: "false" })).toBeNull();
    const fetchImpl = vi.fn();
    expect(startKeepAwake({ env: {}, fetchImpl })).toBeNull();
    vi.advanceTimersByTime(PING_INTERVAL_MS * 3);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("keeps pinging after a failed ping, until stopped", async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new Error("network down")).mockImplementation(async () => okResponse());
    const stop = startKeepAwake({ env: RENDER, fetchImpl });
    await vi.advanceTimersByTimeAsync(PING_INTERVAL_MS * 3);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(PING_INTERVAL_MS * 3);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});

import { expect, it } from "@effect/vitest";
import { vi } from "vitest";
import {
  AUTH_CLIENT_CHANGE_EVENT,
  AUTH_SESSION_CHANGE_EVENT,
  notifyAuthSessionChange,
  reloadAfterImpersonation,
} from "./events.js";

it("notifies query models without retriggering legacy auth listeners", () => {
  const window = new EventTarget();
  const sessionChange = vi.fn();
  const authChange = vi.fn();
  window.addEventListener(AUTH_SESSION_CHANGE_EVENT, sessionChange);
  window.addEventListener(AUTH_CLIENT_CHANGE_EVENT, authChange);
  vi.stubGlobal("window", window);
  try {
    notifyAuthSessionChange();
    expect(sessionChange).toHaveBeenCalledTimes(1);
    expect(authChange).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("reloads after impersonation without notifying the previous user's guards", () => {
  const reload = vi.fn();
  const window = Object.assign(new EventTarget(), { location: { reload } });
  const change = vi.fn();
  window.addEventListener(AUTH_CLIENT_CHANGE_EVENT, change);
  window.addEventListener(AUTH_SESSION_CHANGE_EVENT, change);
  vi.stubGlobal("window", window);
  try {
    reloadAfterImpersonation();
    expect(reload).toHaveBeenCalledExactlyOnceWith();
    expect(change).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

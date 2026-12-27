import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "./id.ts";

test("id works when randomUUID is missing", () => {
  const cryptoObj = globalThis.crypto as Omit<Crypto, "randomUUID"> & { randomUUID?: () => string };
  const previous = cryptoObj.randomUUID;
  cryptoObj.randomUUID = undefined;
  try {
    assert.match(newId(), /^[0-9a-f-]{36}$/);
  } finally {
    cryptoObj.randomUUID = previous;
  }
});

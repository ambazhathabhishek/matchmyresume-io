import assert from "node:assert/strict";
import test from "node:test";
import { emptySession, purgeLegacyStorage } from "../src/lib/session.ts";
test("each session starts independently without importing previous resume data", () => {
  const first = emptySession();
  first.resume = "Synthetic resume";
  assert.equal(emptySession().resume, "");
  assert.equal(emptySession().analysis, null);
});
test("legacy data migration only deletes app-owned keys, never reads or writes", () => {
  const removed: string[] = [];
  const storage = {
    removeItem(key: string) {
      removed.push(key);
    },
    getItem() {
      throw new Error("must not read");
    },
    setItem() {
      throw new Error("must not write");
    },
  };
  purgeLegacyStorage(storage);
  assert.deepEqual(removed, ["mmr:session:v1", "mmr:analysis"]);
});
test("storage denial does not affect memory-only sessions", () => {
  purgeLegacyStorage(undefined);
  assert.doesNotThrow(() =>
    purgeLegacyStorage({
      removeItem() {
        throw new Error("denied");
      },
    }),
  );
});

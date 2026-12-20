import test from "node:test";
import assert from "node:assert/strict";
import { runCronJob } from "../src/lib/run-cron";

const JOBS = [
  "monthly-digest", "newsletter", "sports-sync", "sync-international-rss",
  "sync-search-console", "update-markets", "weather", "weekly-digest",
];

// Avec un mauvais secret, chaque tâche répond 401 avant tout envoi ou écriture.
for (const job of JOBS) {
  test(`la tâche ${job} est joignable sans réseau et vérifie le secret`, async () => {
    process.env.CRON_SECRET = "secret-de-test";
    const res = await runCronJob(`/api/cron/${job}`, "mauvais-secret");
    assert.equal(res?.status, 401);
  });
}

test("une tâche inconnue est refusée", async () => {
  assert.equal(await runCronJob("/api/cron/inconnue", "x"), null);
  assert.equal(await runCronJob("constructor", "x"), null);
});

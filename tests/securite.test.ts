import test from "node:test";
import assert from "node:assert/strict";
import { isBadBot } from "../src/lib/bot-detector";
import { scoreQuiz } from "../src/lib/quiz";
import { hit, isLimited, resetLimit } from "../src/lib/rate-limit";
import { hashToken, passwordFingerprint } from "../src/lib/secrets";
import { jsonForScript } from "../src/lib/site";
import { getFestiveGreeting } from "../src/lib/season";

test("un téléphone CUBOT n'est pas pris pour un robot", () => {
  assert.equal(isBadBot("Mozilla/5.0 (Linux; Android 12; CUBOT NOTE 20) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"), false);
  assert.equal(isBadBot("AhrefsBot/7.0"), true);
  assert.equal(isBadBot("UnknownBot/1.0"), true);
  assert.equal(isBadBot("Slackbot-LinkExpanding 1.0"), false);
});

test("le score du quiz ne compte que les bonnes réponses aux questions du quiz", () => {
  const questions = [{ id: "a", answer: 0 }, { id: "b", answer: 2 }];
  assert.equal(scoreQuiz(questions, { a: 0, b: 2 }), 2);
  assert.equal(scoreQuiz(questions, { a: 0, b: 1, z: 5 }), 1);
  for (const invalid of [undefined, null, true, "perfect", []]) assert.equal(scoreQuiz(questions, invalid), 0);
});

test("la limite bloque puis se lève", () => {
  for (let i = 0; i < 3; i++) assert.equal(hit("k", 3, 60000), true);
  assert.equal(isLimited("k", 3), true);
  assert.equal(hit("k", 3, 60000), false);
  resetLimit("k");
  assert.equal(isLimited("k", 3), false);
});

test("l'empreinte change avec le mot de passe, et le jeton n'est pas stocké en clair", () => {
  assert.notEqual(passwordFingerprint("hash1"), passwordFingerprint("hash2"));
  assert.notEqual(hashToken("abc"), "abc");
});

test("un titre ne peut pas fermer la balise script", () => {
  const out = jsonForScript({ t: "</script><script>alert(1)" });
  assert.ok(!out.includes("<"));
  assert.equal(JSON.parse(out).t, "</script><script>alert(1)");
});

test("l'habillage suit le calendrier", () => {
  assert.equal(getFestiveGreeting(new Date("2026-11-30T12:00:00Z")), null);
  assert.match(getFestiveGreeting(new Date("2026-12-25T12:00:00Z"))!, /Noël/);
  assert.match(getFestiveGreeting(new Date("2027-01-06T23:00:00Z"))!, /2027/);
  assert.equal(getFestiveGreeting(new Date("2027-01-07T00:00:00Z")), null);
});

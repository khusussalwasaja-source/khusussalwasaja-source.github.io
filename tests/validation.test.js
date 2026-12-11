import test from "node:test";
import assert from "node:assert/strict";
import { validateAnswer, validateQuestion } from "../functions/_utils.js";

test("accepts a valid question and trims whitespace", () => {
  assert.equal(validateQuestion("  This is a valid question?  "), "This is a valid question?");
});

test("rejects questions outside the allowed length", () => {
  assert.equal(validateQuestion("short"), null);
  assert.equal(validateQuestion("x".repeat(2001)), null);
  assert.equal(validateQuestion(null), null);
});

test("accepts valid answers and rejects invalid answers", () => {
  assert.equal(validateAnswer("A helpful answer."), "A helpful answer.");
  assert.equal(validateAnswer(" "), null);
  assert.equal(validateAnswer("x".repeat(5001)), null);
});

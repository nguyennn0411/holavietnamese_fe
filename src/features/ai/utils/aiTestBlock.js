/** Backend codes: AI_BLOCKED_DURING_TEST (3005), AI_TEST_QUESTION_BLOCKED (3006), both HTTP 409. */
const AI_TEST_BLOCK_CODES = new Set([3005, 3006]);

/** True when Hola AI refused because the learner is in a test or asked about an unpassed test question. */
export function isAiTestBlockedError(error) {
  return error?.status === 409 && AI_TEST_BLOCK_CODES.has(Number(error?.code));
}

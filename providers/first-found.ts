/**
 * Tries `attempt` on each input in turn and returns the first result. When
 * nothing is found but some attempt failed, rethrows that failure: the answer
 * is then unknown, not "not found".
 */
export async function firstFound<I, R>(
  inputs: I[],
  attempt: (input: I) => Promise<R | null>,
): Promise<R | null> {
  const errors: unknown[] = [];
  for (const input of inputs) {
    try {
      const result = await attempt(input);
      if (result != null) return result;
    } catch (err) {
      errors.push(err);
    }
  }
  if (errors.length > 0) throw errors[0];
  return null;
}

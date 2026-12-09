/**
 * Doubles the numeric input supplied by the caller and returns the result.
 * This deliberately small pure function demonstrates a project-owned method
 * without React state, browser APIs, network calls, or backend dependencies.
 * The preview validates its input and output before displaying the result.
 */
export function multiplyByTwo(value: number): number {
  return value * 2
}

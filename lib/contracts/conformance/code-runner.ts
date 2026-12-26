import type { CodeRunner } from "../code-runner";
import { guard, type Violations } from "./shared";

/**
 * Conformance runner for CodeRunner implementations.
 */
export async function runCodeRunnerConformance(name: string, factory: () => CodeRunner): Promise<Violations> {
  const violations: Violations = [];
  const runner = factory();

  await guard(async () => {
    if (!runner.name) violations.push(`${name}: runner must have a name`);

    const result = await runner.run({
      language: "javascript",
      code: "console.log('hello');",
    });

    if (typeof result.ok !== "boolean") violations.push(`${name}: result.ok must be boolean`);
    if (typeof result.stdout !== "string") violations.push(`${name}: result.stdout must be string`);
    if (typeof result.stderr !== "string") violations.push(`${name}: result.stderr must be string`);
    if (typeof result.runtimeMs !== "number") violations.push(`${name}: result.runtimeMs must be number`);
    if (typeof result.timedOut !== "boolean") violations.push(`${name}: result.timedOut must be boolean`);
    if (!Array.isArray(result.testResults)) violations.push(`${name}: result.testResults must be an array`);
    if (typeof result.passedCount !== "number") violations.push(`${name}: result.passedCount must be number`);
    if (typeof result.totalCount !== "number") violations.push(`${name}: result.totalCount must be number`);
    if (typeof result.provider !== "string") violations.push(`${name}: result.provider must be string`);
  }, "basic execution conformance", violations);

  return violations;
}

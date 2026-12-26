import { describe, it, expect } from "vitest";
import { InMemoryCodeRunner } from "@/lib/contracts/code-runner";
import { VmJsCodeRunner } from "@/lib/code-runner/providers";
import { runCodeRunnerConformance } from "@/lib/contracts/conformance/code-runner";

describe("CodeRunner Conformance and Implementation", () => {
  it("passes conformance for InMemoryCodeRunner", async () => {
    const violations = await runCodeRunnerConformance("InMemoryCodeRunner", () => new InMemoryCodeRunner());
    expect(violations).toEqual([]);
  });

  it("passes conformance for VmJsCodeRunner", async () => {
    const violations = await runCodeRunnerConformance("VmJsCodeRunner", () => new VmJsCodeRunner());
    expect(violations).toEqual([]);
  });

  it("captures stdout correctly in VmJsCodeRunner", async () => {
    const runner = new VmJsCodeRunner();
    const result = await runner.run({
      language: "javascript",
      code: "console.log('Hello, World!');",
    });
    expect(result.ok).toBe(true);
    expect(result.stdout.trim()).toBe("Hello, World!");
  });

  it("evaluates test cases correctly", async () => {
    const runner = new VmJsCodeRunner();
    const result = await runner.run({
      language: "javascript",
      code: "function add(a, b) { return a + b; }",
      testCases: [
        { name: "adds positive numbers", expression: "add(2, 3)", expected: "5" },
        { name: "adds negative numbers", expression: "add(-1, -1)", expected: "-2" },
      ],
    });
    expect(result.passedCount).toBe(2);
    expect(result.totalCount).toBe(2);
    expect(result.testResults[0].passed).toBe(true);
    expect(result.testResults[1].passed).toBe(true);
  });

  it("handles infinite loop timeout protection", async () => {
    const runner = new VmJsCodeRunner();
    const result = await runner.run({
      language: "javascript",
      code: "while(true) {}",
      timeoutMs: 200,
    });
    expect(result.timedOut).toBe(true);
    expect(result.ok).toBe(false);
  });

  it("isolates sandbox against process and require", async () => {
    const runner = new VmJsCodeRunner();
    const result = await runner.run({
      language: "javascript",
      code: "console.log(typeof process, typeof require);",
    });
    expect(result.ok).toBe(true);
    expect(result.stdout.trim()).toBe("undefined undefined");
  });
});

export type SupportedLanguage = "javascript" | "typescript" | "python";

export type CodeTestCase = {
  name: string;
  expression: string;
  expected: string;
};

export type CodeTestResult = {
  name: string;
  passed: boolean;
  actual?: string;
  expected: string;
  error?: string;
};

export type CodeRunRequest = {
  language: SupportedLanguage;
  code: string;
  testCases?: CodeTestCase[];
  timeoutMs?: number;
};

export type CodeRunResult = {
  ok: boolean;
  stdout: string;
  stderr: string;
  runtimeMs: number;
  timedOut: boolean;
  testResults: CodeTestResult[];
  passedCount: number;
  totalCount: number;
  provider: string;
};

export interface CodeRunner {
  readonly name: string;
  run(req: CodeRunRequest): Promise<CodeRunResult>;
}

export class InMemoryCodeRunner implements CodeRunner {
  readonly name = "in-memory";

  async run(req: CodeRunRequest): Promise<CodeRunResult> {
    const start = Date.now();
    const testResults: CodeTestResult[] = [];
    let passedCount = 0;

    if (req.testCases) {
      for (const tc of req.testCases) {
        const passed = tc.expression.includes("true") || tc.expression.includes("pass") || tc.expression === tc.expected;
        testResults.push({
          name: tc.name,
          passed,
          actual: passed ? tc.expected : "false",
          expected: tc.expected,
        });
        if (passed) passedCount++;
      }
    }

    return {
      ok: true,
      stdout: "Mock stdout: " + req.code.slice(0, 50),
      stderr: "",
      runtimeMs: Date.now() - start,
      timedOut: false,
      testResults,
      passedCount,
      totalCount: req.testCases?.length ?? 0,
      provider: this.name,
    };
  }
}

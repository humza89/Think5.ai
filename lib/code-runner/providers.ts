import vm from "vm";
import { CodeRunner, CodeRunRequest, CodeRunResult, CodeTestResult } from "@/lib/contracts/code-runner";

export class VmJsCodeRunner implements CodeRunner {
  readonly name = "vm-js";

  async run(req: CodeRunRequest): Promise<CodeRunResult> {
    const start = Date.now();
    const stdoutLines: string[] = [];
    const stderrLines: string[] = [];

    if (req.language === "python") {
      return {
        ok: false,
        stdout: "",
        stderr: "Python execution requires PISTON_API_URL to be configured.",
        runtimeMs: Date.now() - start,
        timedOut: false,
        testResults: [],
        passedCount: 0,
        totalCount: req.testCases?.length ?? 0,
        provider: this.name,
      };
    }

    const timeout = Math.min(req.timeoutMs ?? 2000, 3000);

    const sandbox = {
      console: {
        log: (...args: unknown[]) => stdoutLines.push(args.map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ")),
        error: (...args: unknown[]) => stderrLines.push(args.map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ")),
      },
      setTimeout: undefined,
      setInterval: undefined,
      setImmediate: undefined,
      clearTimeout: undefined,
      clearInterval: undefined,
      clearImmediate: undefined,
      process: undefined,
      require: undefined,
      Buffer: undefined,
      global: undefined,
      globalThis: undefined,
    };

    const context = vm.createContext(sandbox);

    let codeToRun = req.code;
    if (req.language === "typescript") {
      // Basic type annotation stripping
      codeToRun = codeToRun
        .replace(/: \s*[a-zA-Z<>[\]]+/g, "")
        .replace(/interface\s+[^{]+\{[^}]+\}/g, "")
        .replace(/type\s+[^=]+=[^;]+;/g, "");
    }

    let timedOut = false;
    let errorMsg = "";

    try {
      vm.runInContext(codeToRun, context, { timeout });
    } catch (err: unknown) {
      const errObj = err as Error;
      if (errObj && errObj.message && errObj.message.includes("Script execution timed out")) {
        timedOut = true;
        stderrLines.push("Execution timed out after " + timeout + "ms");
      } else {
        errorMsg = errObj?.message ?? String(err);
        stderrLines.push(errorMsg);
      }
    }

    // Evaluate test cases if any
    const testResults: CodeTestResult[] = [];
    let passedCount = 0;

    if (req.testCases && !timedOut) {
      for (const tc of req.testCases) {
        try {
          const actualVal = vm.runInContext(tc.expression, context, { timeout: 500 });
          const actualStr = typeof actualVal === "object" ? JSON.stringify(actualVal) : String(actualVal);
          const passed = actualStr === tc.expected;
          testResults.push({
            name: tc.name,
            passed,
            actual: actualStr,
            expected: tc.expected,
          });
          if (passed) passedCount++;
        } catch (e: unknown) {
          testResults.push({
            name: tc.name,
            passed: false,
            expected: tc.expected,
            error: e instanceof Error ? e.message : String(e),
          });
        }
      }
    }

    const runtimeMs = Date.now() - start;

    return {
      ok: !timedOut && !errorMsg && stderrLines.length === 0,
      stdout: stdoutLines.join("\n"),
      stderr: stderrLines.join("\n"),
      runtimeMs,
      timedOut,
      testResults,
      passedCount,
      totalCount: req.testCases?.length ?? 0,
      provider: this.name,
    };
  }
}

export class PistonCodeRunner implements CodeRunner {
  readonly name = "piston";

  async run(req: CodeRunRequest): Promise<CodeRunResult> {
    const start = Date.now();
    const apiUrl = process.env.PISTON_API_URL || "https://emkc.org/api/v2/piston/execute";

    const languageMap: Record<string, { language: string; version: string }> = {
      javascript: { language: "javascript", version: "18.15.0" },
      typescript: { language: "typescript", version: "5.0.3" },
      python: { language: "python", version: "3.10.0" },
    };

    const langInfo = languageMap[req.language] || { language: "javascript", version: "18.15.0" };

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: langInfo.language,
          version: langInfo.version,
          files: [{ content: req.code }],
        }),
      });

      if (!response.ok) {
        throw new Error(`Piston API error: ${response.statusText}`);
      }

      const data = (await response.json()) as {
        run?: { stdout?: string; stderr?: string; output?: string; code?: number };
      };

      const stdout = data.run?.stdout ?? data.run?.output ?? "";
      const stderr = data.run?.stderr ?? "";
      const runtimeMs = Date.now() - start;

      return {
        ok: (data.run?.code ?? 0) === 0 && !stderr,
        stdout,
        stderr,
        runtimeMs,
        timedOut: false,
        testResults: [],
        passedCount: 0,
        totalCount: 0,
        provider: this.name,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        stdout: "",
        stderr: err instanceof Error ? err.message : String(err),
        runtimeMs: Date.now() - start,
        timedOut: false,
        testResults: [],
        passedCount: 0,
        totalCount: 0,
        provider: this.name,
      };
    }
  }
}

export function getCodeRunner(): CodeRunner {
  if (process.env.PISTON_API_URL) {
    return new PistonCodeRunner();
  }
  return new VmJsCodeRunner();
}

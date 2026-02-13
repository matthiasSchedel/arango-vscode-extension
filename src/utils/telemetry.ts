import * as vscode from "vscode";

type Reporter = {
  sendTelemetryEvent(eventName: string, properties?: Record<string, string>): void;
  dispose(): void;
};

export class TelemetryService implements vscode.Disposable {
  private reporter: Reporter | undefined;

  constructor(private readonly extensionId: string, private readonly extensionVersion: string) {
    // The key is intentionally empty in OSS builds by default.
    const instrumentationKey = process.env.ARANGODB_EXTENSION_AI_KEY;
    if (!instrumentationKey) {
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
      const TelemetryReporter = require("@vscode/extension-telemetry").default ?? require("@vscode/extension-telemetry");
      this.reporter = new TelemetryReporter(this.extensionId, this.extensionVersion, instrumentationKey) as Reporter;
    } catch {
      this.reporter = undefined;
    }
  }

  sendEvent(name: string, properties?: Record<string, string>): void {
    if (!vscode.env.isTelemetryEnabled) {
      return;
    }

    this.reporter?.sendTelemetryEvent(name, properties);
  }

  dispose(): void {
    this.reporter?.dispose();
  }
}

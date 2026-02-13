import * as fs from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("AQL grammar", () => {
  it("contains keyword scope", async () => {
    const grammar = JSON.parse(await fs.readFile("syntaxes/aql.tmLanguage.json", "utf8"));
    const keywordPattern = grammar.repository.keywords.patterns[0];
    expect(keywordPattern.name).toBe("keyword.control.aql");
  });

  it("contains string and numeric scopes", async () => {
    const grammar = JSON.parse(await fs.readFile("syntaxes/aql.tmLanguage.json", "utf8"));
    expect(grammar.repository.strings.patterns[0].name).toContain("string.quoted");
    expect(grammar.repository.numbers.patterns[0].name).toBe("constant.numeric.aql");
  });

  it("contains function and bind parameter scopes", async () => {
    const grammar = JSON.parse(await fs.readFile("syntaxes/aql.tmLanguage.json", "utf8"));
    expect(grammar.repository.functions.patterns[0].name).toBe("support.function.aql");
    expect(grammar.repository.bindParams.patterns[0].name).toBe("variable.parameter.aql");
  });
});

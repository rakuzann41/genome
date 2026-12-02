import { test } from "node:test";
import assert from "node:assert/strict";
import { frequencySummary, frequency } from "../../apps/web/lib/gnomad.ts";
import type { Job, GnomadSample } from "../../apps/web/lib/api.ts";
const job = (samples: GnomadSample[]) =>
  ({ gnomad_status: "found", gnomad: { samples } }) as Pick<
    Job,
    "gnomad_status" | "gnomad"
  >;
test("missing, zero denominator, filtered zero and observed rare variant stay distinct", () => {
  assert.match(
    frequencySummary({ gnomad_status: "not_found", gnomad: null }).title,
    /не найдена/,
  );
  assert.match(
    frequencySummary(
      job([{ kind: "exome", ac: 0, an: 0, af: null, filters: [] }]),
    ).title,
    /проверки/,
  );
  assert.match(
    frequencySummary(
      job([{ kind: "exome", ac: 0, an: 100, af: 0, filters: ["AC0"] }]),
    ).title,
    /не наблюдался/,
  );
  assert.match(
    frequencySummary(
      job([
        { kind: "exome", ac: 2, an: 1460618, af: 2 / 1460618, filters: [] },
      ]),
    ).title,
    /редкий/,
  );
  assert.notEqual(frequency(1e-12), "0%");
});
test("summary chooses higher passing frequency and never sums overlapping callsets", () => {
  const result = frequencySummary(
    job([
      { kind: "exome", ac: 1, an: 10000, af: 0.0001, filters: [] },
      { kind: "genome", ac: 10, an: 100, af: 0.1, filters: [] },
    ]),
  );
  assert.equal(result.selected?.kind, "genome");
  assert.equal(result.selected?.an, 100);
  assert.doesNotMatch(result.title, /редкий/);
  assert.equal(
    frequencySummary(
      job([{ kind: "exome", ac: 2, an: 100, af: 0.02, filters: ["RF"] }]),
    ).selected,
    undefined,
  );
});

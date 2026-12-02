import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classificationCopy,
  conditionLabel,
} from "../../apps/web/lib/clinvar-terms.ts";

test("classification context stays separate when the same source term is used", () => {
  const inherited = classificationCopy("germline", "Uncertain significance");
  const cancer = classificationCopy("oncogenicity", "Uncertain significance");
  assert.notEqual(inherited.title, cancer.title);
  assert.notEqual(inherited.explanation, cancer.explanation);
  assert.match(
    classificationCopy("somatic_impact", "Tier I - Strong").explanation,
    /опухолевых контекстах/,
  );
});
test("unknown terms are retained instead of inferred or assigned a stronger category", () => {
  assert.equal(
    classificationCopy("somatic_impact", "Tier I / Tier II").value,
    "Tier I / Tier II",
  );
  assert.equal(
    classificationCopy("new category", "new classification").value,
    "new classification",
  );
  assert.equal(
    conditionLabel("Unknown rare condition"),
    "Unknown rare condition",
  );
});

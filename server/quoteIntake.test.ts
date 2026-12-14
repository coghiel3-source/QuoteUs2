import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuoteSubmission } from "./quoteIntake";
import { campaignSourceLabel } from "../shared/campaignSource";

const base = {
  type: "Rent Guarantee",
  clientName: "Test Landlord",
  email: "landlord@example.test",
  phone: "555-0100",
  postalCode: "M5V 1A1",
  priority: "Medium",
  source: "Web Form",
  details: { monthlyRent: 2500 },
  internalNotes: "",
};

test("known campaign ID is stored as its staff source label", () => {
  const quote = parseQuoteSubmission({ ...base, campaign: "rent_clock" });
  assert.equal(quote.source, "Rent Clock");
  assert.equal((quote as any).campaign, undefined);
  assert.deepEqual({ ...quote, source: base.source }, parseQuoteSubmission(base));
});

test("unknown, malformed or absent campaigns fall back to the submitted source", () => {
  for (const campaign of [undefined, null, "", "Rent_Clock", "rent_clock&email=x@y.z", "toString", "__proto__", 42, { id: "rent_clock" }]) {
    const quote = parseQuoteSubmission({ ...base, campaign });
    assert.equal(quote.source, "Web Form", `campaign=${String(campaign)}`);
    assert.ok(!JSON.stringify(quote).includes("x@y.z"));
  }
  assert.equal(parseQuoteSubmission({ ...base, source: undefined, campaign: "bogus" }).source, undefined);
  assert.equal(campaignSourceLabel("constructor"), null);
});

test("invalid submissions are rejected even with a valid campaign, so nothing is stored", () => {
  assert.throws(() => parseQuoteSubmission({ campaign: "rent_clock" }));
  assert.throws(() => parseQuoteSubmission({ ...base, type: "Not a type", campaign: "rent_clock" }));
  assert.throws(() => parseQuoteSubmission(null));
});

test("lead fields other than source are passed through unchanged", () => {
  const quote = parseQuoteSubmission({ ...base, campaign: "rent_clock" });
  for (const key of ["type", "clientName", "email", "phone", "postalCode", "priority", "details", "internalNotes"] as const) {
    assert.deepEqual(quote[key], base[key]);
  }
});

import { insertQuoteSchema, type InsertQuote } from "@shared/schema";
import { campaignSourceLabel } from "@shared/campaignSource";

/**
 * Validates a public quote submission. A recognised `campaign` ID replaces the
 * generic web source with its staff label; unknown or missing values leave the
 * submitted source untouched. Throws on invalid quote data so nothing is stored.
 */
export function parseQuoteSubmission(body: unknown): InsertQuote {
  const { campaign, ...rest } = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const quote = insertQuoteSchema.parse(rest);
  const label = campaignSourceLabel(campaign);
  return label ? { ...quote, source: label } : quote;
}

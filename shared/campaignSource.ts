/**
 * Allowlisted acquisition campaigns that may be recorded with a received enquiry.
 * Only these IDs are ever sent or stored; any other value is ignored so arbitrary
 * query strings or personal data never reach a lead record.
 */
export const CAMPAIGN_SOURCES = {
  rent_clock: "Rent Clock",
} as const;

export type CampaignId = keyof typeof CAMPAIGN_SOURCES;

export function isCampaignId(value: unknown): value is CampaignId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CAMPAIGN_SOURCES, value);
}

/** Staff-facing source label for a known campaign ID, or null when unknown. */
export function campaignSourceLabel(value: unknown): string | null {
  return isCampaignId(value) ? CAMPAIGN_SOURCES[value] : null;
}

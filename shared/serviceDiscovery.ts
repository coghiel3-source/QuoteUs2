export interface ServiceFact {
  name: string;
  summary: string;
  prepare: string[];
}

// Public service facts only: no prices, provider guarantees, ratings or credentials.
export const serviceFacts: Record<string, ServiceFact> = {
  "/auto": {
    name: "Ontario auto insurance quote requests",
    summary: "QuoteUs.ca helps Ontario drivers request auto insurance quotes by sharing their vehicle, driving history and coverage needs with a broker. A quote request does not activate insurance.",
    prepare: ["Your licence class and driving history", "Vehicle details and regular drivers", "Annual distance, commute and desired coverage"],
  },
  "/home-insurance": {
    name: "Ontario home insurance quote requests",
    summary: "QuoteUs.ca helps Ontario homeowners request insurance quotes for their property. Describe the home and the protection you want so a broker can review your needs.",
    prepare: ["The property address and building details", "How the property is occupied", "Current coverage and the requested start date"],
  },
  "/tenant": {
    name: "Tenant insurance quote requests",
    summary: "QuoteUs.ca helps renters request tenant insurance quotes. Tenant insurance and a landlord’s rent non-payment protection are different products; ask the broker which options fit your needs.",
    prepare: ["The rental address and occupancy details", "An estimate of personal belongings", "The liability limit and start date you want"],
  },
  "/travel": {
    name: "Travel insurance quote requests",
    summary: "QuoteUs.ca helps travellers request insurance quotes for their trip. Eligibility, medical questions and covered events depend on the policy offered; review the wording before purchasing.",
    prepare: ["Destination and travel dates", "Who will travel and their ages", "The type of protection you want to discuss"],
  },
  "/life": {
    name: "Life insurance quote requests",
    summary: "QuoteUs.ca helps people request life insurance quotes based on their needs. Ask a broker about the options, application requirements and exclusions before choosing a policy.",
    prepare: ["The coverage amount you want to discuss", "Your age and relevant application details", "Whether you need term or permanent options explained"],
  },
  "/business": {
    name: "Ontario business insurance quote requests",
    summary: "QuoteUs.ca helps Ontario businesses request insurance quotes. Describe your operations and exposures so a broker can discuss relevant liability and property options.",
    prepare: ["Your business activities and location", "Employees, revenue and property details", "Existing insurance and the risks you want to address"],
  },
  "/pet": {
    name: "Pet insurance quote requests",
    summary: "QuoteUs.ca helps pet owners request insurance quotes for a dog or cat. Ask about eligibility, waiting periods and pre-existing condition exclusions in the policy before purchasing.",
    prepare: ["Your pet’s species, age and breed", "Relevant health history", "The deductible and coverage options you want to discuss"],
  },
  "/mortgage": {
    name: "Ontario mortgage quote requests",
    summary: "QuoteUs.ca helps people request mortgage options in Ontario for a purchase, renewal or refinance. Rates, approval and terms depend on the lender’s review; submitting a request is not approval.",
    prepare: ["Whether you are buying, renewing or refinancing", "Property value and the financing amount", "Your target date and financial details requested by the professional"],
  },
  "/rent-guarantee": {
    name: "Rent Guarantee eligibility requests",
    summary: "QuoteUs.ca helps landlords request a Rent Guarantee eligibility review. Availability, tenant requirements, limits and claim timing depend on the applicable provider agreement. Not available in Quebec.",
    prepare: ["The property address and monthly rent", "Whether occupancy is less than 12 months or at least 12 consecutive months", "The lease and supporting tenant documentation"],
  },
};

export const marketplaceDisclosure = "QuoteUs.ca is a marketplace and intermediary, not an insurer. Submitting a request does not bind coverage. Review the professional’s quote and applicable agreement before making a decision.";

export function getServiceFact(path: string): ServiceFact | undefined {
  return Object.prototype.hasOwnProperty.call(serviceFacts, path) ? serviceFacts[path] : undefined;
}

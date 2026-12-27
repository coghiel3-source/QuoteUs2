export interface ServiceFact {
  name: string;
  summary: string;
  prepare: string[];
  label: string;
  faqs: { question: string; answer: string }[];
}

// Public service facts only: no prices, provider guarantees, ratings or credentials.
export const serviceFacts: Record<string, ServiceFact> = {
  "/auto": {
    name: "Ontario auto insurance quote requests",
    summary: "QuoteUs.ca helps Ontario drivers request auto insurance quotes by sharing their vehicle, driving history and coverage needs with a broker. A quote request does not activate insurance.",
    prepare: ["Your licence class and driving history", "Vehicle details and regular drivers", "Annual distance, commute and desired coverage"],
    label: "Auto Insurance",
    faqs: [
      { question: "Does requesting an auto quote insure my car?", answer: "No. A quote request does not activate insurance. Review the quote and agreement with the professional, and confirm when coverage starts before you drive." },
      { question: "What affects the information a broker asks for?", answer: "A broker reviews your vehicle, driving history, regular drivers, how you use the car and the coverage you want." },
    ],
  },
  "/home-insurance": {
    name: "Ontario home insurance quote requests",
    summary: "QuoteUs.ca helps Ontario homeowners request insurance quotes for their property. Describe the home and the protection you want so a broker can review your needs.",
    prepare: ["The property address and building details", "How the property is occupied", "Current coverage and the requested start date"],
    label: "Home Insurance",
    faqs: [
      { question: "Does requesting a home quote cover my property?", answer: "No. Submitting a request does not bind coverage. Confirm the start date and terms with the professional before relying on any protection." },
      { question: "Why does a broker ask how the home is occupied?", answer: "How a property is occupied can change which coverage fits, so say whether you live there, rent it out or use it another way." },
    ],
  },
  "/tenant": {
    name: "Tenant insurance quote requests",
    summary: "QuoteUs.ca helps renters request tenant insurance quotes. Tenant insurance and a landlord’s rent non-payment protection are different products; ask the broker which options fit your needs.",
    prepare: ["The rental address and occupancy details", "An estimate of personal belongings", "The liability limit and start date you want"],
    label: "Tenant Insurance",
    faqs: [
      { question: "Is tenant insurance the same as Rent Guarantee?", answer: "No. Tenant insurance and a landlord’s rent non-payment protection are different products. Ask the broker which options fit your needs." },
      { question: "Does requesting a tenant quote start my coverage?", answer: "No. Submitting a request does not bind coverage. Confirm the start date with the professional." },
    ],
  },
  "/travel": {
    name: "Travel insurance quote requests",
    summary: "QuoteUs.ca helps travellers request insurance quotes for their trip. Eligibility, medical questions and covered events depend on the policy offered; review the wording before purchasing.",
    prepare: ["Destination and travel dates", "Who will travel and their ages", "The type of protection you want to discuss"],
    label: "Travel Insurance",
    faqs: [
      { question: "Will every travel event be covered?", answer: "No. Eligibility, medical questions and covered events depend on the policy offered. Review the wording before purchasing." },
      { question: "Does requesting a travel quote insure my trip?", answer: "No. Submitting a request does not bind coverage. Confirm your policy is in place before you travel." },
    ],
  },
  "/life": {
    name: "Life insurance quote requests",
    summary: "QuoteUs.ca helps people request life insurance quotes based on their needs. Ask a broker about the options, application requirements and exclusions before choosing a policy.",
    prepare: ["The coverage amount you want to discuss", "Your age and relevant application details", "Whether you need term or permanent options explained"],
    label: "Life Insurance",
    faqs: [
      { question: "Should I choose term or permanent life insurance?", answer: "It depends on your needs. Ask a broker to explain both, including application requirements and exclusions, before choosing." },
      { question: "Does requesting a life quote give me coverage?", answer: "No. Submitting a request does not bind coverage. Coverage depends on the application and the policy offered." },
    ],
  },
  "/business": {
    name: "Ontario business insurance quote requests",
    summary: "QuoteUs.ca helps Ontario businesses request insurance quotes. Describe your operations and exposures so a broker can discuss relevant liability and property options.",
    prepare: ["Your business activities and location", "Employees, revenue and property details", "Existing insurance and the risks you want to address"],
    label: "Business Insurance",
    faqs: [
      { question: "What should I tell a broker about my business?", answer: "Describe your activities, location, employees, revenue, property, existing insurance and the risks you want to address." },
      { question: "Does requesting a business quote insure my business?", answer: "No. Submitting a request does not bind coverage. Review the quote and agreement before making a decision." },
    ],
  },
  "/pet": {
    name: "Pet insurance quote requests",
    summary: "QuoteUs.ca helps pet owners request insurance quotes for a dog or cat. Ask about eligibility, waiting periods and pre-existing condition exclusions in the policy before purchasing.",
    prepare: ["Your pet’s species, age and breed", "Relevant health history", "The deductible and coverage options you want to discuss"],
    label: "Pet Insurance",
    faqs: [
      { question: "Are pre-existing conditions covered for dogs and cats?", answer: "Policies can exclude pre-existing conditions. Check the exclusions, waiting periods and eligibility in the policy before purchasing." },
      { question: "Does requesting a pet quote insure my pet?", answer: "No. Submitting a request does not bind coverage." },
    ],
  },
  "/mortgage": {
    name: "Ontario mortgage quote requests",
    summary: "QuoteUs.ca helps people request mortgage options in Ontario for a purchase, renewal or refinance. Rates, approval and terms depend on the lender’s review; submitting a request is not approval.",
    prepare: ["Whether you are buying, renewing or refinancing", "Property value and the financing amount", "Your target date and financial details requested by the professional"],
    label: "Mortgage",
    faqs: [
      { question: "Is submitting a mortgage request an approval?", answer: "No. Rates, approval and terms depend on the lender’s review." },
      { question: "Can I ask about renewing or refinancing?", answer: "Yes. You can request options for a purchase, renewal or refinance in Ontario." },
    ],
  },
  "/rent-guarantee": {
    name: "Rent Guarantee eligibility requests",
    summary: "QuoteUs.ca helps landlords request a Rent Guarantee eligibility review. Availability, tenant requirements, limits and claim timing depend on the applicable provider agreement. Not available in Quebec.",
    prepare: ["The property address and monthly rent", "Whether occupancy is less than 12 months or at least 12 consecutive months", "The lease and supporting tenant documentation"],
    label: "Rent Guarantee",
    faqs: [], // This page already has its own FAQ section.
  },
};

export const marketplaceDisclosure = "QuoteUs.ca is a marketplace and intermediary, not an insurer. Submitting a request does not bind coverage. Review the professional’s quote and applicable agreement before making a decision.";

export function getServiceFact(path: string): ServiceFact | undefined {
  return Object.prototype.hasOwnProperty.call(serviceFacts, path) ? serviceFacts[path] : undefined;
}

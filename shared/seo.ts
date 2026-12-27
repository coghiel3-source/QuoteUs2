import { getServiceFact } from "./serviceDiscovery";

export const SEO_ORIGIN = "https://quoteus.ca";
export const SEO_IMAGE = `${SEO_ORIGIN}/opengraph.jpg`;
export const PUBLIC_ROBOTS = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

// Only routes with actual public pages belong here (and in the sitemap).
export const publicPages: Record<string, { title: string; description: string }> = {
  "/rent-clock": { title: "Unpaid Rent Calculator for Landlords | QuoteUs.ca", description: "Estimate potential unpaid rent using monthly rent, affected units and months missed. Explore illustrative scenarios and check Rent Guarantee eligibility." },
  "/guides": { title: "Ontario Insurance & Landlord Guides | QuoteUs.ca", description: "Find Ontario auto quote resources, the landlord Rent Guarantee guide, and an unpaid rent calculator to help you decide what to do next." },
  "/": { title: "Insurance Quotes in Ontario & Rent Guarantee | QuoteUs.ca", description: "Explore auto, home, tenant and business insurance quotes, plus rent guarantee options for landlords. Tell QuoteUs.ca what you need to get started." },
  "/auto": { title: "Auto Insurance Quotes in Ontario | QuoteUs.ca", description: "Looking for auto insurance in Ontario? Share your vehicle and driving details to explore coverage options through QuoteUs.ca. Request a quote online." },
  "/home-insurance": { title: "Home Insurance Quotes in Ontario | QuoteUs.ca", description: "Request an Ontario home insurance quote. Share your property and occupancy details with QuoteUs.ca to discuss coverage needs with a broker." },
  "/tenant": { title: "Tenant Insurance Quotes for Renters | QuoteUs.ca", description: "Request tenant insurance quotes through QuoteUs.ca. Share your rental and coverage needs, then discuss belongings and liability protection with a broker." },
  "/travel": { title: "Travel Insurance Quotes for Your Trip | QuoteUs.ca", description: "Request travel insurance quotes through QuoteUs.ca. Discuss your trip and protection needs, then review eligibility, policy limits and exclusions." },
  "/life": { title: "Life Insurance Quotes: Discuss Your Options | QuoteUs.ca", description: "Request life insurance quotes through QuoteUs.ca. Discuss term and permanent options, application requirements and coverage needs with a broker." },
  "/business": { title: "Business Insurance Quotes in Ontario | QuoteUs.ca", description: "Request an Ontario business insurance quote. Tell QuoteUs.ca about your operations, property and liability needs to connect with a broker." },
  "/pet": { title: "Pet Insurance Quotes for Dogs & Cats | QuoteUs.ca", description: "Request pet insurance quotes for your dog or cat through QuoteUs.ca. Ask about eligibility, waiting periods, deductibles and pre-existing condition exclusions." },
  "/mortgage": { title: "Ontario Mortgage Quotes: Buy, Renew or Refinance | QuoteUs.ca", description: "Request mortgage options in Ontario for buying, renewing or refinancing. Share your needs through QuoteUs.ca. Approval and terms depend on lender review." },
  "/compare": { title: "Vehicle Comparison Tool | QuoteUs.ca", description: "See how different vehicles compare for insurance costs, safety and risk factors." },
  "/about": { title: "About QuoteUs.ca | Insurance Made Simple", description: "Learn about QuoteUs.ca and our approach to making insurance simpler for Canadians." },
  "/contact": { title: "Contact Us | QuoteUs.ca", description: "Have questions? Reach out to the QuoteUs.ca team for support or inquiries." },
  "/rent-guarantee": { title: "Rent Guarantee for Canadian Landlords | QuoteUs.ca", description: "Worried about unpaid rent? Explore rent guarantee for eligible tenancies and request an eligibility review. Terms apply. Not available in Quebec." },
  "/rent-guarantee-guide": { title: "Landlord Guide to Rent Guarantee & Unpaid Rent | QuoteUs.ca", description: "Understand rent guarantee, tenant insurance differences, existing-tenancy eligibility and what to prepare before applying. Read the QuoteUs.ca landlord guide." },
  "/privacy": { title: "Privacy Policy | QuoteUs.ca", description: "Read how QuoteUs.ca collects, uses and protects personal information." },
  "/terms": { title: "Terms of Service | QuoteUs.ca", description: "Read the terms governing use of the QuoteUs.ca platform and services." },
};

const privatePaths = new Set([
  "/profile", "/forgot-password", "/reset-password",
  "/dashboard", "/admin", "/broker/credits", "/login", "/rep",
  "/rg-payment/success", "/customer-portal", "/customer-portal/success",
]);
const tokenPaths = /^\/(?:doc-upload|sign|doc-sign|service-sign|invoice-sign|ad-preview)\/[^/]+$/;

export function classifyPage(path: string): "public" | "private" | "missing" {
  if (Object.prototype.hasOwnProperty.call(publicPages, path)) return "public";
  if (privatePaths.has(path) || tokenPaths.test(path)) return "private";
  return "missing";
}

export function canonicalUrl(path: string): string {
  return `${SEO_ORIGIN}${path}`;
}

/** Shared by initial HTML and client navigation: no invented credentials or reviews. */
export function structuredDataForPage(path: string) {
  if (classifyPage(path) !== "public") return undefined;
  const page = publicPages[path];
  const service = getServiceFact(path);
  const url = canonicalUrl(path);
  const organizationId = `${SEO_ORIGIN}/#organization`;
  const siteId = `${SEO_ORIGIN}/#website`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization", "@id": organizationId, name: "QuoteUs.ca", url: SEO_ORIGIN,
        description: "A marketplace and intermediary for insurance quote requests and Rent Guarantee eligibility enquiries.",
      },
      { "@type": "WebSite", "@id": siteId, name: "QuoteUs.ca", url: SEO_ORIGIN, publisher: { "@id": organizationId }, inLanguage: "en-CA" },
      {
        "@type": path === "/guides" ? "CollectionPage" : "WebPage",
        "@id": `${url}#webpage`, url, name: page.title, description: page.description,
        inLanguage: "en-CA", isPartOf: { "@id": siteId },
        ...(service ? { mainEntity: { "@id": `${url}#service` }, breadcrumb: { "@id": `${url}#breadcrumb` } } : {}),
      },
      ...(service ? [{
        "@type": "Service", "@id": `${url}#service`, url,
        name: service.name, serviceType: service.name, description: service.summary,
        provider: { "@id": organizationId },
      }, {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SEO_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: service.label, item: url },
        ],
      }] : []),
      // Must match the questions shown on the page (see ServiceDiscovery).
      ...(service?.faqs.length ? [{
        "@type": "FAQPage", "@id": `${url}#faq`, url,
        mainEntity: service.faqs.map(({ question, answer }) => ({
          "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      }] : []),
    ],
  };
}
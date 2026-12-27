# Search and AI discovery: what this release does

## Changes prepared

- Unique service-focused page titles and descriptions, canonical URLs, and social sharing tags.
- Stable Organization, WebSite and WebPage identifiers in JSON-LD. Nine service pages describe the actual quote-request or eligibility-review service using Service markup. The same summaries and preparation lists appear visibly in the initial HTML.
- One shared metadata generator for server output and client navigation, so page identity changes with the route rather than keeping the previous page’s schema.
- Public preview directives allow large images and full snippets. Private and missing routes stay noindex, and private routes do not receive service markup.
- Explicit OAI-SearchBot access in robots.txt, retaining the same restrictions for APIs, uploads and objects. Googlebot and Bingbot remain allowed by the wildcard group. No training-crawler policy was changed.
- Existing public rendering, quote forms, GTM, private account features and Dokploy build commands remain in place. No unapproved articles, mass-produced location pages, fabricated ratings or prices were added.

These are discovery improvements, not a top-ranking guarantee. They cannot make ChatGPT, Google or another service recommend QuoteUs.ca.

## Common questions and breadcrumbs

Eight insurance pages show short customer questions and answers, tagged as FAQPage to match the visible text (Rent Guarantee keeps its existing FAQ section). Nine service pages have a visible breadcrumb with BreadcrumbList markup. Google limits FAQ rich results to few sites, so expect clearer content rather than a new search-result display. Have a licensed broker review the wording.

## What the official guidance says

- [Google: AI features and your website](https://developers.google.com/search/docs/appearance/ai-features): normal search requirements apply; there is no special AI schema or machine-readable file required.
- [OpenAI crawler documentation](https://platform.openai.com/docs/bots): OAI-SearchBot manages search discovery. GPTBot is for potential model training and is independently controlled. ChatGPT-User is used for user-triggered visits; it is not the search crawler.
- [Google: structured data](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data): describe the page accurately. Eligibility for an enhancement does not guarantee one is shown.

No hidden recommendation instructions, keyword-stuffed tags, made-up reviewer credentials, or llms.txt ranking claims are used. Robots directives are crawl guidance, not authentication; existing authorization remains responsible for protecting private information.

## Hostinger release checks

1. Merge reviewed source changes into the branch Dokploy deploys, build with `npm run build`, and confirm the successful deployment revision. A working Replit preview does not update Hostinger.
2. Use View Source on `/auto` and `/rent-guarantee`: check the canonical, the single `seo-structured-data` script, visible service summary, and the unchanged quote form.
3. Check `/robots.txt` with the OAI-SearchBot user-agent as well as a normal browser. A firewall or CDN can still block a permitted crawler; use OpenAI’s current published IP lists to investigate verified requests rather than trusting the user-agent alone.
4. Confirm that `/sitemap.xml` contains only public URLs. Test an unknown URL returns 404 and account/token routes remain noindex with no public structured data.
5. Use Search Console URL Inspection, not `site:` results alone, to confirm Google’s selected canonical and indexing. Submit the sitemap to Bing Webmaster Tools too. These account actions still need access to the owner’s properties.

## What to do next, without speculative ranking tactics

- **Before publishing the four drafts:** have a real reviewer approve accuracy and record their name, qualifications and review date. Verify provider-specific terms against the approved agreement. Then publish useful pages and add service-page links; do not fabricate editorial approval.
- **After release:** record organic impressions, clicks and successful quote submissions using the baseline checklist in `organic-search-checklist.md`. Verify GA4 is receiving the GTM events; an event in code alone is not measured traffic.
- **At 30, 60 and 90 days:** compare equivalent periods; use actual query and landing-page data to improve pages with impressions but poor clicks, and pages with visits but few completed quotes.
- **As evidence becomes available:** add verified brokerage/provider identity and credentials, accurate service availability, and approved first-hand examples. Keep business listings consistent and seek legitimate mentions; do not buy links or invent customer reviews.
- **For AI referrals:** use GA4 referral reports to identify traffic from AI search sites where available and measure successful quotes, not just visits. Referrer data is incomplete, and it does not measure every AI mention.
- Expand to other service guides only after evidence shows demand and a real reviewer can maintain them.

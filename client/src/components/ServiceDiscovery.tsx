import { getServiceFact, marketplaceDisclosure } from "@shared/serviceDiscovery";

export default function ServiceDiscovery({ path }: { path: string }) {
  const service = getServiceFact(path);
  if (!service) return null;
  return (
    <section className="container mx-auto max-w-5xl px-4 py-10" aria-labelledby="service-details-title">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted-foreground">
        <a className="underline underline-offset-4" href="/">Home</a>
        <span aria-hidden="true"> › </span>
        <span aria-current="page">{service.label}</span>
      </nav>
      <div className="rounded-xl border bg-muted/30 p-5 sm:p-7">
        <h2 id="service-details-title" className="text-xl font-bold">About {service.name}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{service.summary}</p>
        <h3 className="mt-5 font-semibold">What should I prepare?</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {service.prepare.map(item => <li key={item}>{item}</li>)}
        </ul>
        {service.faqs.length > 0 && (
          <>
            <h3 className="mt-5 font-semibold">Common questions</h3>
            {service.faqs.map(({ question, answer }) => (
              <div key={question} className="mt-3 text-sm">
                <h4 className="font-medium">{question}</h4>
                <p className="mt-1 leading-relaxed text-muted-foreground">{answer}</p>
              </div>
            ))}
          </>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{marketplaceDisclosure}</p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a className="text-primary underline underline-offset-4" href="/guides">Explore Guides &amp; Tools</a>
          <a className="text-primary underline underline-offset-4" href="/contact">Ask QuoteUs.ca a question</a>
        </div>
      </div>
    </section>
  );
}

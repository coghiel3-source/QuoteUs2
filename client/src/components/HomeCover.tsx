import { Link } from "wouter";
import coverImage from "@/assets/home-cover.webp";

// Hotspot positions are percentages of the artwork, so never crop the image.
const hotspots = [
  { href: "/", label: "QuoteUs.ca homepage", left: 3.99543, top: 4.01338, width: 41.09589, height: 21.18172 },
  { href: "/auto", label: "Auto insurance quote", left: 2.85388, top: 52.39688, width: 7.02055, height: 14.49275 },
  { href: "/home-insurance", label: "Home insurance quote", left: 9.93151, top: 52.39688, width: 7.81963, height: 14.49275 },
  { href: "/business", label: "Business insurance quote", left: 17.80822, top: 52.39688, width: 7.87671, height: 14.49275 },
  { href: "/travel", label: "Travel insurance quote", left: 25.74201, top: 52.39688, width: 7.81963, height: 14.49275 },
  { href: "/tenant", label: "Tenant insurance quote", left: 33.61872, top: 52.39688, width: 7.36301, height: 14.49275 },
  { href: "/auto", label: "Get your quote today", left: 5.19406, top: 73.69008, width: 32.81963, height: 10.59086 },
];

const mobileLinks = [
  { href: "/auto", label: "Auto" },
  { href: "/home-insurance", label: "Home" },
  { href: "/business", label: "Business" },
  { href: "/travel", label: "Travel" },
  { href: "/tenant", label: "Tenant" },
];

export default function HomeCover() {
  return (
    <section aria-labelledby="home-cover-title" className="bg-white">
      <h1 id="home-cover-title" className="sr-only">Compare Insurance Quotes in Minutes</h1>
      <div className="relative mx-auto max-w-[1752px] leading-none">
        <img
          src={coverImage}
          width={1752}
          height={897}
          className="block h-auto w-full"
          alt="QuoteUs.ca: Compare insurance quotes in minutes. Auto, home, business, travel and tenant insurance. Get your quote today."
        />
        {hotspots.map(({ label, href, ...box }) => (
          <Link
            key={label}
            href={href}
            aria-label={label}
            title={label}
            className="absolute block rounded-lg hover:bg-primary/10 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-primary"
            style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
          />
        ))}
      </div>
      {/* The picture's buttons are too small to tap on phones. */}
      <nav aria-label="Insurance quote categories" className="flex flex-wrap justify-center gap-2 p-3 sm:hidden">
        <Link href="/auto" className="w-full rounded-lg bg-accent px-4 py-3 text-center font-semibold text-white">Get Your Quote Today</Link>
        {mobileLinks.map(link => (
          <Link key={link.href} href={link.href} className="rounded-lg border px-4 py-2 font-semibold text-primary">{link.label}</Link>
        ))}
      </nav>
    </section>
  );
}

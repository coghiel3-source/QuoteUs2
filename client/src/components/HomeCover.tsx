import { Link } from "wouter";
import coverImage from "@/assets/home-cover.webp";

// Hotspot positions are percentages of the artwork, so never crop the image.
const hotspots = [
  { href: "/", label: "QuoteUs.ca homepage", left: 4.10724, top: 3.9019, width: 40.33086, height: 21.18172 },
  { href: "/auto", label: "Auto insurance quote", left: 2.79521, top: 53.40022, width: 7.07359, height: 13.37793 },
  { href: "/home-insurance", label: "Home insurance quote", left: 9.98289, top: 53.40022, width: 7.75813, height: 13.37793 },
  { href: "/business", label: "Business insurance quote", left: 17.85511, top: 53.40022, width: 7.87222, height: 13.37793 },
  { href: "/travel", label: "Travel insurance quote", left: 25.84141, top: 53.40022, width: 7.70108, height: 13.37793 },
  { href: "/tenant", label: "Tenant insurance quote", left: 33.65659, top: 53.40022, width: 7.35881, height: 13.37793 },
  { href: "/auto", label: "Get your quote today", left: 5.13406, top: 74.13601, width: 32.915, height: 10.70234 },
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
      <div className="relative mx-auto max-w-[1753px] leading-none">
        <img
          src={coverImage}
          width={1753}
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

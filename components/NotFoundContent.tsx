import { Compass } from "lucide-react";
import Button from "@/components/ui/Button";

/** Body of the 404 page, shared by the root and (site) not-found files. */
export default function NotFoundContent() {
  return (
    <section className="bg-brand-soft relative isolate overflow-hidden py-24 sm:py-32">
      <div className="container-page max-w-2xl text-center">
        <span className="icon-tile mx-auto h-16 w-16 animate-float rounded-2xl" aria-hidden="true">
          <Compass className="h-8 w-8" strokeWidth={1.6} />
        </span>
        <p className="mt-8 font-display text-sm font-bold uppercase tracking-[0.2em] text-gold-700">Error 404</p>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">We couldn&apos;t find that page</h1>
        <p className="mt-5 text-lg text-slate-600">The page may have moved, or the programme may no longer be listed.</p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/" arrow>
            Go to the home page
          </Button>
          <Button href="/courses" variant="outline">
            Explore Courses
          </Button>
          <Button href="/contact" variant="ghost">
            Contact us
          </Button>
        </div>
      </div>
    </section>
  );
}

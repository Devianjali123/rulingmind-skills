"use client";

import { BrainCircuit, Cloud, Code, Compass, LogIn, MessageSquare, Server, ShieldCheck, UserCheck } from "lucide-react";
import { useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

const ROUTE = [
  { icon: Compass, title: "Explore programmes", body: "Compare outcomes, level, format and duration." },
  { icon: MessageSquare, title: "Send an enquiry", body: "Tell us your goals; no payment on this site." },
  { icon: UserCheck, title: "Our team responds", body: "We review your enquiry and confirm details." },
  { icon: LogIn, title: "Learn on RULINGMIND Learn", body: "Access your course through Learner Login." },
];

// Chips sit on the card's top and bottom edges so they never cover its text.
const CHIPS = [
  { icon: Cloud, label: "Cloud", pos: "-top-5 left-6", anim: "animate-float" },
  { icon: ShieldCheck, label: "Cybersecurity", pos: "-top-5 left-1/2 -translate-x-1/2", anim: "animate-float-slow" },
  { icon: Code, label: "Web & digital", pos: "-top-5 right-6", anim: "animate-float" },
  { icon: BrainCircuit, label: "AI & software", pos: "-bottom-5 left-10", anim: "animate-float-slow" },
  { icon: Server, label: "IT operations", pos: "-bottom-5 right-10", anim: "animate-float" },
];

/**
 * Decorative hero illustration: the enquiry-to-learning route with floating
 * learning-area chips. Tilts gently in 3D with the pointer on desktop
 * (Motion springs applied from script, so the strict style CSP is respected).
 * Static for reduced motion and touch devices.
 */
export default function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-9, 9]), { stiffness: 120, damping: 18 });
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 18 });
  const tilt = useRef<HTMLDivElement>(null);

  // Apply the spring values from script (CSSOM), never as a server-rendered
  // style attribute, which the strict style CSP would block.
  useEffect(() => {
    const el = tilt.current;
    if (!el) return;
    const update = () => {
      el.style.transform = `rotateX(${rotateX.get()}deg) rotateY(${rotateY.get()}deg)`;
    };
    const offX = rotateX.on("change", update);
    const offY = rotateY.on("change", update);
    return () => {
      offX();
      offY();
    };
  }, [rotateX, rotateY]);

  function onMove(e: React.PointerEvent) {
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - r.left) / r.width - 0.5);
    y.set((e.clientY - r.top) / r.height - 0.5);
  }
  function onLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <div ref={ref} aria-hidden="true" onPointerMove={onMove} onPointerLeave={onLeave} className="relative mx-auto w-full max-w-md perspective-[1200px] lg:max-w-none">
      <div className="absolute inset-6 -z-10 rounded-[2rem] bg-azure-500/30 blur-3xl" />
      <div ref={tilt} className="relative transform-3d">
        {/* Route card */}
        <div className="glass relative rounded-3xl p-6 shadow-2xl shadow-navy-950/50 sm:px-7 sm:py-9">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">Your learning route</p>
            <span className="flex gap-1.5">
              <span className="h-2 w-2 rounded-full bg-white/25" />
              <span className="h-2 w-2 rounded-full bg-white/25" />
              <span className="h-2 w-2 rounded-full bg-gold-400" />
            </span>
          </div>
          <ol className="relative mt-6 space-y-3">
            <svg className="absolute left-[1.45rem] top-6 h-[calc(100%-3rem)] w-px overflow-visible text-gold-400/60" preserveAspectRatio="none" viewBox="0 0 1 100">
              <line x1="0.5" y1="0" x2="0.5" y2="100" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" className="animate-dash" />
            </svg>
            {ROUTE.map((s, i) => (
              <li key={s.title} className="relative flex items-start gap-4 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/10 transition-colors hover:bg-white/[0.08]">
                <span className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${i === 3 ? "bg-gold-500 text-navy-950" : "bg-white/10 text-white"}`}>
                  <s.icon className="h-5 w-5" strokeWidth={1.8} />
                  {i === 0 && <span className="absolute inset-0 animate-pulse-ring rounded-xl ring-2 ring-gold-400" />}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{s.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-navy-200">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Floating learning-area chips (hidden on small screens to keep it clean) */}
        {CHIPS.map((c) => (
          <div key={c.label} className={`absolute hidden translate-z-12 sm:block ${c.pos}`}>
            <div className={`glass flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-navy-950/40 ${c.anim}`}>
              <c.icon className="h-4 w-4 text-gold-300" strokeWidth={2} />
              {c.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import { SectionHeading } from "@/components/ui/SectionHeading";

const FAQ_ITEMS = [
  {
    question: "Is my data stored?",
    answer:
      "Workload configurations are persisted locally in your browser so reloads never lose your inputs. Server-side database storage only happens when you explicitly save or generate a report URL—and public report links strip your email address and company name.",
  },
  {
    question: "How accurate is this?",
    answer:
      "TokenLedger never asks an LLM to calculate costs. Every dollar figure comes from deterministic TypeScript math backed by official provider per-token, cache, and batch rate cards with verification dates. Your actual bill still depends on real token variance and cache hit rates.",
  },
  {
    question: "Why use an LLM only for plain-English intake?",
    answer:
      "Estimating token counts and splitting messy descriptions into structured workload lines is where engineers get stuck. An LLM is great at parsing prose into a strict Zod schema—which you review and edit first—while deterministic code handles 100% of the financial math.",
  },
  {
    question: "What if my workload is already optimized?",
    answer:
      "If estimated savings are under $50/month or your stack is already on the right tier, TokenLedger tells you directly instead of inventing inflated savings, and lets you opt in to price-drop alerts.",
  },
  {
    question: "How does Meterline fit in?",
    answer:
      "TokenLedger is free with no login required. Teams uncovering over $1,000/month in potential savings can optionally request a call with Meterline to capture committed-use discounts (20% off list) and automated smart routing.",
  },
] as const;

export function TrustFaqSection() {
  return (
    <section id="faq" className="py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Transparency & Trust"
          title="Built for skeptical engineers."
          description="Clear boundaries on privacy, math accuracy, and how AI is—and isn't—used inside the product."
          align="center"
        />

        <dl className="mt-10 divide-y divide-[#e2e8f0] rounded-xl border border-[#e2e8f0] bg-white">
          {FAQ_ITEMS.map((item) => (
            <div key={item.question} className="p-6">
              <dt className="text-base font-semibold text-[#0b1220]">
                {item.question}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-[#475569]">
                {item.answer}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

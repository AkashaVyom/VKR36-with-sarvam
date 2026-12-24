import React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { PageHero } from "@/components/shared/PageHero";
import { buttonClass } from "@/components/ui/Button";

const muted = "text-light-on-surface-variant dark:text-dark-on-surface-variant";
const TALK = [
  { who: "Customer", lang: "te", text: "ఇమిడా ఒక లీటర్ ఉందా? ధర ఎంత?" },
  { who: "Agent", lang: "te", text: "ఉంది. ఒక బాటిల్ ధర 685 రూపాయలు. ఎన్ని కావాలి?" },
  { who: "Customer", lang: "te", text: "పది బాటిల్స్ పంపండి." },
  { who: "Agent", lang: "te", text: "మీ ఆర్డర్ అభ్యర్థనను షాపుకు పంపాను. వారు ఆమోదించాక మీకు ఫోన్ చేస్తారు." },
];

export default function AiAgentPublicPage() {
  return (
    <PublicLayout>
      <PageHero
        label="AI agent"
        title="Answers your customers in Telugu, Hindi and English"
        text="Customers ask about stock and prices by voice or text. The agent reads your live stock, answers, and sends you order requests to approve."
      >
        <Link href="/register" className={buttonClass({ size: "lg" })}>
          Create your account <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <h2 className="text-3xl font-semibold">What it does</h2>
          <ul className="mt-6 space-y-4 text-base">
            {[
              "Tells customers what is available and at what price, from your live stock.",
              "Takes an order request with the customer’s name and phone number.",
              "Answers questions about timings, delivery and returns that you write down once.",
              "Marks a conversation when a person from your team should call back.",
            ].map((line) => (
              <li key={line} className="flex gap-3">
                <Check className="mt-1 h-4 w-4 shrink-0 text-accent-brand" /> {line}
              </li>
            ))}
          </ul>
          <h2 className="mt-12 text-3xl font-semibold">What it can’t do</h2>
          <p className={`mt-4 text-base leading-relaxed ${muted}`}>
            It can’t change stock, prices, bills or dues. A sale is made only when you approve the request. It doesn’t
            answer phone calls yet, because that needs a number from a calling company. Voice needs a Google Gemini or
            Sarvam AI key, and what customers say is processed by that company.
          </p>
        </div>
        <figure>
          <div className="space-y-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 dark:border-dark-outline-variant dark:bg-dark-surface-container-low">
            {TALK.map((line, i) => (
              <p
                key={i}
                lang={line.lang}
                className={
                  line.who === "Customer"
                    ? "ml-auto max-w-[85%] rounded-lg bg-accent-brand px-4 py-2.5 text-white"
                    : "max-w-[85%] rounded-lg bg-light-surface-container-low px-4 py-2.5 dark:bg-dark-surface-container"
                }
              >
                <span className="sr-only">{line.who}: </span>
                {line.text}
              </p>
            ))}
          </div>
          <figcaption className={`mt-3 text-sm ${muted}`}>
            An example. The customer asks for the price of a 1 litre bottle, then orders ten.
          </figcaption>
        </figure>
      </section>
    </PublicLayout>
  );
}

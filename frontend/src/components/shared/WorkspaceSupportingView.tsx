import React from "react";
import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { WorkspaceLayout } from "@/components/layouts/WorkspaceLayout";
import { EmptyState } from "@/components/feedback/FeedbackStates";
import { buttonClass } from "@/components/ui/Button";
import { isDemoModeEnabled } from "@/lib/api/client";

/** Says plainly that a part is not built yet, and points to the parts that work. */
export function NotReady({
  title,
  description,
  links = [],
}: {
  title: string;
  description: string;
  links?: { href: string; label: string }[];
}) {
  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-light-primary-container text-accent-brand dark:bg-dark-primary-container">
        <Clock3 className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-3xl font-semibold">{title}</h1>
      <p className="mt-3 text-base leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {links.map((l, i) => (
          <Link key={l.href} href={l.href} className={buttonClass({ variant: i ? "outline" : "accent" })}>
            {l.label} {i === 0 && <ArrowRight className="h-4 w-4" />}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** A workspace page without a finished screen. With sample data it shows an empty sample list. */
export function WorkspaceSupportingView({
  workspaceId,
  title,
  description,
  links,
}: {
  workspaceId: string;
  title: string;
  description: string;
  links?: { href: string; label: string }[];
}) {
  return (
    <WorkspaceLayout workspaceId={workspaceId}>
      {isDemoModeEnabled() ? (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {description}
            </p>
          </div>
          <EmptyState
            title="No sample data here"
            description="Switch sample data off to use this page with your own records."
          />
        </div>
      ) : (
        <NotReady title={title} description={description} links={links} />
      )}
    </WorkspaceLayout>
  );
}

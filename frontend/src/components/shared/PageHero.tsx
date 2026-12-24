import React from "react";

/** The navy top of a public page. */
export function PageHero({
  label,
  title,
  text,
  children,
}: {
  label: string;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="dark bg-navy-glow text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <p className="text-sm font-medium text-dark-accent">{label}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight text-white sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-300">{text}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

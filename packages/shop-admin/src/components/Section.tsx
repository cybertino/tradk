import type { ReactNode } from 'react';

/** A part of a page, with its heading if it has one. */
export function Section({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8 space-y-3 [[data-slot=page-title]+&]:mt-0">
      {title && <h2 className="text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

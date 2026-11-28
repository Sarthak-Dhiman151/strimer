"use client";

import { useActionState } from "react";

import {
  submitPlacementReport,
  type FormState,
} from "@/app/c/[slug]/placements/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileWidget } from "@/components/turnstile-widget";

const EMPTY: FormState = {};

const currentYear = new Date().getFullYear();

export function PlacementForm({
  collegeId,
  slug,
}: {
  collegeId: string;
  slug: string;
}) {
  const [state, formAction, pending] = useActionState(
    submitPlacementReport,
    EMPTY,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="collegeId" value={collegeId} />
      <input type="hidden" name="slug" value={slug} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="branch" className="text-sm font-medium">
            Branch
          </label>
          <Input
            id="branch"
            name="branch"
            required
            minLength={2}
            maxLength={60}
            placeholder="e.g. CSE"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="year" className="text-sm font-medium">
            Placement year
          </label>
          <Input
            id="year"
            name="year"
            type="number"
            inputMode="numeric"
            min={1990}
            max={currentYear}
            step={1}
            required
            placeholder={String(currentYear)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="medianLpa" className="text-sm font-medium">
            Median package (₹ LPA)
          </label>
          <Input
            id="medianLpa"
            name="medianLpa"
            type="number"
            inputMode="decimal"
            min={0.01}
            max={500}
            step={0.01}
            required
            placeholder="e.g. 12.5"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="offersCount" className="text-sm font-medium">
            Offers in your batch{" "}
            <span className="text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="offersCount"
            name="offersCount"
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            step={1}
            placeholder="e.g. 85"
          />
        </div>
      </div>

      <TurnstileWidget />

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="sm" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Submit report"}
      </Button>
    </form>
  );
}

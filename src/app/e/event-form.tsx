"use client";

import { useActionState } from "react";
import { alertError, btnPrimary, input, label } from "@/components/ui";
import { copy } from "@/lib/copy";
import { EVENT_LIMITS } from "@/lib/domain/events";
import type { EventActionState } from "./actions";

export type EventFormValues = {
  name: string;
  date: string;
  time: string;
  endTime: string;
  place: string;
  notes: string;
};

/** Organizer form for a new or existing event (local Riga date and times). */
export function EventForm({
  action,
  values,
  submitLabel,
}: {
  action: (prev: EventActionState, formData: FormData) => Promise<EventActionState>;
  values: EventFormValues;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: true, message: null });
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="ev-name" className={label}>
          {copy.events.name}
        </label>
        <input
          id="ev-name"
          name="name"
          required
          maxLength={EVENT_LIMITS.name}
          defaultValue={values.name}
          className={input}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="ev-date" className={label}>
            {copy.events.date}
          </label>
          <input id="ev-date" name="date" type="date" required defaultValue={values.date} className={input} />
        </div>
        <div>
          <label htmlFor="ev-time" className={label}>
            {copy.events.time}
          </label>
          <input id="ev-time" name="time" type="time" required defaultValue={values.time} className={input} />
        </div>
        <div>
          <label htmlFor="ev-end" className={label}>
            {copy.events.endTime}
          </label>
          <input id="ev-end" name="endTime" type="time" defaultValue={values.endTime} className={input} />
        </div>
      </div>
      <div>
        <label htmlFor="ev-place" className={label}>
          {copy.events.place}
        </label>
        <input
          id="ev-place"
          name="place"
          maxLength={EVENT_LIMITS.place}
          defaultValue={values.place}
          placeholder={copy.events.placePlaceholder}
          className={input}
        />
      </div>
      <div>
        <label htmlFor="ev-notes" className={label}>
          {copy.events.notes}
        </label>
        <textarea
          id="ev-notes"
          name="notes"
          rows={3}
          maxLength={EVENT_LIMITS.notes}
          defaultValue={values.notes}
          placeholder={copy.events.notesPlaceholder}
          className={`${input} py-2`}
        />
      </div>
      {state.message && !state.ok && (
        <p className={alertError} role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? copy.common.saving : submitLabel}
      </button>
    </form>
  );
}

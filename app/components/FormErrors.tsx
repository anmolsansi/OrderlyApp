'use client';

import { useEffect, useId, useRef } from 'react';

type FieldError = { field_id: string; message: string };
type FormErrorsProps = { errors: readonly FieldError[]; submitted: boolean };

function validProps(value: FormErrorsProps): boolean {
  return Object.keys(value).length === 2 && Object.hasOwn(value, 'errors') && Object.hasOwn(value, 'submitted') && typeof value.submitted === 'boolean' && Array.isArray(value.errors) &&
    value.errors.every(error => error !== null && typeof error === 'object' && Object.keys(error).length === 2 && Object.hasOwn(error, 'field_id') && Object.hasOwn(error, 'message') &&
      typeof error.field_id === 'string' && typeof error.message === 'string' && error.message.trim().length > 0);
}

/**
 * Mount inside the owning form. Set submitted=true for an explicitly rejected
 * submission, and reset to false before a new attempt or background refresh.
 * A failed submission focuses the summary once; refresh failures only announce.
 */
export function FormErrors(props: FormErrorsProps) {
  if (!validProps(props)) return <p role="status" className="live-status-error">Unable to display validation feedback.</p>;
  return <FormErrorSummary {...props} />;
}

function FormErrorSummary({ errors, submitted }: FormErrorsProps) {
  const id = useId();
  const summary = useRef<HTMLDivElement>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (!submitted) focused.current = false;
    if (submitted && errors.length > 0 && !focused.current && summary.current) {
      focused.current = true;
      summary.current.focus();
    }
  }, [submitted, errors.length]);

  useEffect(() => {
    const form = summary.current?.closest('form');
    if (!form) return;
    const descriptions: { field: HTMLElement; token: string }[] = [];
    for (const [index, error] of errors.entries()) {
      const field = document.getElementById(error.field_id);
      if (!(field instanceof HTMLElement) || !form.contains(field) || !field.matches('input,select,textarea,button,[contenteditable=true]')) continue;
      const token = id + '-error-' + index;
      const current = (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      if (!current.includes(token)) {
        field.setAttribute('aria-describedby', [...current, token].join(' '));
        descriptions.push({ field, token });
      }
    }
    return () => {
      for (const { field, token } of descriptions) {
        const remaining = (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(item => item && item !== token);
        if (remaining.length) field.setAttribute('aria-describedby', remaining.join(' '));
        else field.removeAttribute('aria-describedby');
      }
    };
  }, [errors, id]);

  // Persistent polite region allows background updates to be announced without focus.
  return <div ref={summary} tabIndex={errors.length ? -1 : undefined}
    className={errors.length ? 'live-form-errors live-panel' : undefined}
    role={errors.length ? 'region' : undefined} aria-labelledby={errors.length ? id + '-title' : undefined}>
    <span className="live-sr-only" aria-live="polite" aria-atomic="true">
      {!submitted && errors.length > 0 ? 'Unable to complete the update. ' + errors.map(error => error.message).join('. ') : ''}
    </span>
    <div>
      {errors.length > 0 && <>
        <h2 id={id + '-title'}>{submitted ? 'Check the following fields' : 'Unable to complete the update'}</h2>
        <ul>
          {errors.map((error, index) => <li key={index} id={id + '-error-' + index}>
            {error.field_id ? <a href={'#' + error.field_id} onClick={event => {
              // Only this form's own controls may be focused; never arbitrary DOM IDs.
              event.preventDefault();
              const field = document.getElementById(error.field_id);
              if (field instanceof HTMLElement && summary.current?.closest('form')?.contains(field) &&
                  field.matches('input,select,textarea,button,[contenteditable=true]')) field.focus();
            }}>{error.message}</a> : error.message}
          </li>)}
        </ul>
      </>}
    </div>
  </div>;
}

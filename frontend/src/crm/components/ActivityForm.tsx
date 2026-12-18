import { format } from 'date-fns';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../components/Button';
import { Field, fieldAria } from '../../components/Field';
import type { ActivityInput } from '../api';
import { KIND_LABELS } from '../stages';
import type { Activity, LoggedKind } from '../types';

type Values = {
  kind: LoggedKind;
  description: string;
  occurred_at: string;
  follow_up_date: string;
};

const KINDS: LoggedKind[] = ['note', 'call', 'email', 'meeting'];

function localInputValue(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

type Props = {
  activity?: Activity | null;
  /** Resolves to false if the save failed, so the form keeps what was typed. */
  onSubmit: (values: Omit<ActivityInput, 'contact_id' | 'deal_id'>) => Promise<boolean | void>;
  onCancel?: () => void;
  submitLabel?: string;
  compact?: boolean;
};

/** Type, description, when it happened (starts as now) and an optional follow-up date. */
export function ActivityForm({
  activity,
  onSubmit,
  onCancel,
  submitLabel = 'Save',
  compact,
}: Props) {
  const id = useId();
  const startValues = (): Values => ({
    kind: (activity?.kind as LoggedKind) ?? 'note',
    description: activity?.description ?? '',
    occurred_at: localInputValue(activity ? new Date(activity.occurred_at) : new Date()),
    follow_up_date: activity?.follow_up_date ?? '',
  });
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: startValues() });
  const kind = useWatch({ control, name: 'kind' });

  const submit = handleSubmit(async (values) => {
    const saved = await onSubmit({
      kind: values.kind,
      description: values.description.trim(),
      occurred_at: new Date(values.occurred_at).toISOString(),
      follow_up_date: values.follow_up_date || null,
    });
    if (saved !== false && !activity) reset({ ...startValues(), kind: values.kind });
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      className={compact ? 'activity-form activity-form--compact' : 'activity-form'}
    >
      <fieldset className="kind-choice">
        <legend className="visually-hidden">Type</legend>
        {KINDS.map((k) => (
          <label key={k} className="kind-choice__option" data-checked={kind === k}>
            <input type="radio" value={k} {...register('kind')} />
            {KIND_LABELS[k]}
          </label>
        ))}
      </fieldset>
      <Field
        id={`${id}-description`}
        label="Description"
        required
        error={errors.description?.message}
        full
      >
        <textarea
          {...fieldAria(`${id}-description`, errors.description?.message, undefined, true)}
          rows={2}
          placeholder={
            kind === 'note'
              ? 'What happened, or what to remember'
              : `What the ${KIND_LABELS[kind].toLowerCase()} was about`
          }
          {...register('description', {
            validate: (v) => (v.trim() ? true : 'Enter a description'),
          })}
        />
      </Field>
      <div className="activity-form__row">
        <Field id={`${id}-when`} label="When it happened" error={errors.occurred_at?.message}>
          <input
            {...fieldAria(`${id}-when`, errors.occurred_at?.message)}
            type="datetime-local"
            {...register('occurred_at', { validate: (v) => (v ? true : 'Enter when it happened') })}
          />
        </Field>
        <Field id={`${id}-follow-up`} label="Follow-up date (optional)">
          <input id={`${id}-follow-up`} type="date" {...register('follow_up_date')} />
        </Field>
        <div className="activity-form__actions">
          {onCancel && <Button onClick={onCancel}>Cancel</Button>}
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

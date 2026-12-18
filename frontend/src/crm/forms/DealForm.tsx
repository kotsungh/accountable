import { addDays, format } from 'date-fns';
import { useEffect, useId, useMemo } from 'react';
import { Controller, useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { ApiError } from '../../api/client';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, applyServerErrors, fieldAria } from '../../components/Field';
import { RecordPicker, type PickerOption } from '../../components/RecordPicker';
import { centsToDollars, dollarsToCents } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useContacts, useOrganizations, useSaveDeal, type DealInput } from '../api';
import { isOpenStage, STAGES, usualProbability } from '../stages';
import type { Deal, Stage } from '../types';

/** A new open deal's close date starts 30 days from today. A won or lost deal's is today. */
export const NEW_DEAL_CLOSE_DAYS = 30;

/** The fields the form shows an error under. A server error on any other field is shown as a message. */
const SHOWN_ERRORS = [
  'name',
  'organization_id',
  'contact_id',
  'value',
  'probability',
  'close_date',
] as const;

type Values = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
  lost_reason: string;
  notes: string;
};

export type DealDefaults = Partial<Pick<DealInput, 'organization_id' | 'contact_id' | 'stage'>>;

type FormProps = {
  deal?: Deal | null;
  defaults?: DealDefaults;
  organizations: { id: number; name: string }[];
  contacts: {
    id: number;
    name: string;
    organization_id: number | null;
    job_title?: string | null;
  }[];
  onSubmit: (values: DealInput) => Promise<void>;
  onCancel: () => void;
  today?: Date;
};

/** The largest deal value, as the server allows. */
const MAX_DEAL_DOLLARS = 1_000_000_000;

const blank = (value: string) => (value.trim() ? value.trim() : null);

function wholeDollars(value: string): true | string {
  if (!value.trim()) return 'Enter a value in US dollars';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'Enter the value in whole US dollars';
  if (number < 0) return 'Enter a value of $0 or more';
  if (number > MAX_DEAL_DOLLARS) return 'Enter a value of $1,000,000,000 or less';
  if (!Number.isInteger(number)) return 'Enter the value in whole US dollars';
  return true;
}

function probabilityCheck(value: string): true | string {
  const number = Number(value);
  return value.trim() && Number.isInteger(number) && number >= 0 && number <= 100
    ? true
    : 'Enter a probability from 0 to 100';
}

/** The two dates a close date starts at, as yyyy-MM-dd. */
type StartDates = { closed: string; open: string };

function startDates(today: Date): StartDates {
  return {
    closed: format(today, 'yyyy-MM-dd'),
    open: format(addDays(today, NEW_DEAL_CLOSE_DAYS), 'yyyy-MM-dd'),
  };
}

function startingValues(
  deal: Deal | null | undefined,
  defaults: DealDefaults | undefined,
  dates: StartDates,
): Values {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      contact_id: deal.contact_id,
      stage: deal.stage,
      value: String(centsToDollars(deal.value_cents)),
      probability: String(deal.probability ?? usualProbability(deal.stage)),
      close_date: deal.close_date,
      lost_reason: deal.lost_reason ?? '',
      notes: deal.notes ?? '',
    };
  }
  const stage = defaults?.stage ?? 'new';
  return {
    name: '',
    organization_id: defaults?.organization_id ?? null,
    contact_id: defaults?.contact_id ?? null,
    stage,
    value: '',
    probability: String(usualProbability(stage)),
    close_date: isOpenStage(stage) ? dates.open : dates.closed,
    lost_reason: '',
    notes: '',
  };
}

function toInput(values: Values): DealInput {
  const closed = !isOpenStage(values.stage);
  return {
    name: values.name.trim(),
    organization_id: values.organization_id as number,
    contact_id: values.contact_id,
    stage: values.stage,
    value_cents: dollarsToCents(Number(values.value)),
    probability: closed ? null : Number(values.probability),
    close_date: values.close_date,
    lost_reason: values.stage === 'lost' ? blank(values.lost_reason) : null,
    notes: blank(values.notes),
  };
}

/**
 * The close date after a stage change, or null to keep it. A deal that becomes won or lost closes
 * today, as the server will record. A new deal taken back to an open stage gets the usual 30 days.
 */
function closeDateAfterMove(
  from: Stage,
  to: Stage,
  isNewDeal: boolean,
  dates: StartDates,
): string | null {
  if (!isOpenStage(to) && isOpenStage(from)) return dates.closed;
  if (isOpenStage(to) && !isOpenStage(from) && isNewDeal) return dates.open;
  return null;
}

/** Contacts at the chosen organization first, then everyone else. */
function contactOptionsFor(
  contacts: FormProps['contacts'],
  organizations: FormProps['organizations'],
  organizationId: number | null,
): PickerOption[] {
  const isAtOrg = (c: FormProps['contacts'][number]) =>
    organizationId !== null && c.organization_id === organizationId;
  const orgName = organizations.find((o) => o.id === organizationId)?.name;
  const atOrg = contacts.filter(isAtOrg);
  const others = contacts.filter((c) => !isAtOrg(c));
  const option = (c: FormProps['contacts'][number], group?: string) => ({
    id: c.id,
    label: c.name,
    hint: c.job_title,
    group,
  });
  return [
    ...atOrg.map((c) => option(c, `At ${orgName}`)),
    ...others.map((c) => option(c, atOrg.length ? 'Other contacts' : undefined)),
  ];
}

/** The deal form. Values are entered in whole dollars and sent as cents. */
export function DealForm({
  deal,
  defaults,
  organizations,
  contacts,
  onSubmit,
  onCancel,
  today = new Date(),
}: FormProps) {
  const id = useId();
  const notify = useNotify();
  const dates = startDates(today);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: startingValues(deal, defaults, dates) });

  // The dialog opens on "Loading…" while the records for the pickers load, so the first field
  // takes focus itself once the form is there.
  useEffect(() => setFocus('name'), [setFocus]);

  const stage = useWatch({ control, name: 'stage' });
  const organizationId = useWatch({ control, name: 'organization_id' });
  const open = isOpenStage(stage);

  const orgOptions: PickerOption[] = useMemo(
    () => organizations.map((o) => ({ id: o.id, label: o.name })),
    [organizations],
  );
  const contactOptions = useMemo(
    () => contactOptionsFor(contacts, organizations, organizationId),
    [contacts, organizations, organizationId],
  );

  // `stage` is still the stage before this change: the form renders again after it.
  function changeStage(next: Stage) {
    setValue('probability', String(usualProbability(next)));
    const closeDate = closeDateAfterMove(stage, next, !deal, dates);
    if (closeDate) setValue('close_date', closeDate);
  }

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toInput(values));
    } catch (error) {
      const handled =
        error instanceof ApiError &&
        applyServerErrors(error.fieldErrors, setError, SHOWN_ERRORS, { value_cents: 'value' });
      if (!handled) notify.failed(error);
    }
  });

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <Field id={`${id}-name`} label="Name" required error={errors.name?.message} full>
          <input
            {...fieldAria(`${id}-name`, errors.name?.message, undefined, true)}
            {...register('name', {
              validate: (v) => (v.trim() ? true : 'Enter a name'),
              maxLength: { value: 200, message: 'Keep the name to 200 characters or fewer' },
            })}
            autoComplete="off"
          />
        </Field>
        <Field
          id={`${id}-org`}
          label="Organization"
          required
          error={errors.organization_id?.message}
        >
          <Controller
            control={control}
            name="organization_id"
            rules={{ validate: (v) => (v !== null ? true : 'Choose an organization') }}
            render={({ field }) => (
              <RecordPicker
                id={`${id}-org`}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={orgOptions}
                placeholder="Choose an organization"
                searchLabel="Search organizations"
                invalid={!!errors.organization_id}
                describedBy={errors.organization_id ? `${id}-org-error` : undefined}
              />
            )}
          />
        </Field>
        <Field id={`${id}-contact`} label="Main contact" error={errors.contact_id?.message}>
          <Controller
            control={control}
            name="contact_id"
            render={({ field }) => (
              <RecordPicker
                id={`${id}-contact`}
                value={field.value}
                onChange={field.onChange}
                options={contactOptions}
                placeholder="Choose a contact"
                emptyLabel="No main contact"
                searchLabel="Search contacts"
                invalid={!!errors.contact_id}
                describedBy={errors.contact_id ? `${id}-contact-error` : undefined}
              />
            )}
          />
        </Field>
        <Field id={`${id}-stage`} label="Stage">
          <select
            id={`${id}-stage`}
            {...register('stage', {
              onChange: (event) => changeStage(event.target.value as Stage),
            })}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id={`${id}-value`}
          label="Value in US dollars"
          required
          error={errors.value?.message}
        >
          <div className="input-prefix">
            <span aria-hidden="true">$</span>
            <input
              {...fieldAria(`${id}-value`, errors.value?.message, undefined, true)}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              {...register('value', { validate: wholeDollars })}
            />
          </div>
        </Field>
        <ProbabilityField
          id={`${id}-probability`}
          stage={stage}
          error={errors.probability?.message}
          registration={register('probability', {
            validate: (v) => (!isOpenStage(stage) ? true : probabilityCheck(v)),
          })}
        />
        <Field
          id={`${id}-close`}
          label={open ? 'Expected close date' : 'Close date'}
          required
          error={errors.close_date?.message}
        >
          <input
            {...fieldAria(`${id}-close`, errors.close_date?.message, undefined, true)}
            type="date"
            {...register('close_date', { validate: (v) => (v ? true : 'Enter a close date') })}
          />
        </Field>
        {stage === 'lost' && (
          <Field id={`${id}-reason`} label="Lost reason" hint="Optional">
            <input
              {...fieldAria(`${id}-reason`, undefined, 'Optional')}
              {...register('lost_reason')}
              autoComplete="off"
            />
          </Field>
        )}
        <Field id={`${id}-notes`} label="Notes" full>
          <textarea id={`${id}-notes`} {...register('notes')} rows={3} />
        </Field>
      </div>
      <div className="dialog__footer">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}

/** The probability, which the stage fills in, and which is fixed for won and lost deals. */
function ProbabilityField({
  id,
  stage,
  error,
  registration,
}: {
  id: string;
  stage: Stage;
  error?: string;
  registration: UseFormRegisterReturn;
}) {
  const open = isOpenStage(stage);
  const hint = open ? undefined : `Fixed at ${usualProbability(stage)}% for ${stage} deals`;
  return (
    <Field id={id} label="Probability %" error={error} hint={hint}>
      <div className="input-prefix input-suffix">
        <input
          {...fieldAria(id, error, open ? undefined : 'fixed')}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          readOnly={!open}
          {...registration}
        />
        <span aria-hidden="true">%</span>
      </div>
    </Field>
  );
}

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  defaults?: DealDefaults;
  onSaved?: (id: number) => void;
  returnFocusTo?: () => HTMLElement | null | undefined;
};

export function DealFormDialog({
  open,
  onOpenChange,
  deal,
  defaults,
  onSaved,
  returnFocusTo,
}: DialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? 'Edit deal' : 'New deal'}
      wide
      returnFocusTo={returnFocusTo}
    >
      {open && (
        <ConnectedDealForm
          deal={deal}
          defaults={defaults}
          onDone={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function ConnectedDealForm({
  deal,
  defaults,
  onDone,
  onSaved,
}: {
  deal?: Deal | null;
  defaults?: DealDefaults;
  onDone: () => void;
  onSaved?: (id: number) => void;
}) {
  const notify = useNotify();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const save = useSaveDeal();
  if (!organizations.data || !contacts.data) return <p className="loading">Loading…</p>;
  return (
    <DealForm
      deal={deal}
      defaults={defaults}
      organizations={organizations.data}
      contacts={contacts.data}
      onCancel={onDone}
      onSubmit={async (values) => {
        try {
          const saved = await save.mutateAsync({ id: deal?.id, values });
          notify.saved('Deal saved');
          onDone();
          onSaved?.(saved.id);
        } catch (error) {
          if (error instanceof ApiError && Object.keys(error.fieldErrors).length) throw error;
          notify.failed(error);
        }
      }}
    />
  );
}

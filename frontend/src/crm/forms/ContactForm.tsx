import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiError } from '../../api/client';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, applyServerErrors, fieldAria } from '../../components/Field';
import { RecordPicker } from '../../components/RecordPicker';
import { useNotify } from '../../lib/notify';
import { useOrganizations, useSaveContact, type ContactInput } from '../api';
import { STATUSES } from '../stages';
import type { Contact, Status } from '../types';

type Values = {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  status: Status;
  notes: string;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const blank = (value: string) => (value.trim() ? value.trim() : null);
const isEmailOrEmpty = (value: string) => !value.trim() || EMAIL.test(value.trim());

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
  /** Starting values for a new contact, such as the organization. */
  defaults?: Partial<Pick<ContactInput, 'organization_id' | 'status'>>;
  onSaved?: (id: number) => void;
};

export function ContactFormDialog({ open, onOpenChange, contact, defaults, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? 'Edit contact' : 'New contact'}
      wide
    >
      {open && (
        <ContactForm
          contact={contact}
          defaults={defaults}
          onDone={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function startingValues(contact?: Contact | null, defaults?: Props['defaults']): Values {
  if (contact) {
    return {
      name: contact.name,
      email: contact.email ?? '',
      phone: contact.phone ?? '',
      job_title: contact.job_title ?? '',
      organization_id: contact.organization_id,
      status: contact.status,
      notes: contact.notes ?? '',
    };
  }
  return {
    name: '',
    email: '',
    phone: '',
    job_title: '',
    organization_id: defaults?.organization_id ?? null,
    status: defaults?.status ?? 'lead',
    notes: '',
  };
}

function toInput(values: Values): ContactInput {
  return {
    name: values.name.trim(),
    email: blank(values.email),
    phone: blank(values.phone),
    job_title: blank(values.job_title),
    notes: blank(values.notes),
    organization_id: values.organization_id,
    status: values.status,
  };
}

function ContactForm({
  contact,
  defaults,
  onDone,
  onSaved,
}: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const id = useId();
  const notify = useNotify();
  const save = useSaveContact();
  const organizations = useOrganizations();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: startingValues(contact, defaults) });

  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ id: contact?.id, values: toInput(values) });
      notify.saved('Contact saved');
      onDone();
      onSaved?.(saved.id);
    } catch (error) {
      if (!(
        error instanceof ApiError &&
        applyServerErrors(error.fieldErrors, setError, ['name', 'email', 'organization_id'])
      ))
        notify.failed(error);
    }
  });

  const orgOptions = (organizations.data ?? []).map((o) => ({
    id: o.id,
    label: o.name,
    hint: o.industry,
  }));

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <Field id={`${id}-name`} label="Name" required error={errors.name?.message}>
          <input
            {...fieldAria(`${id}-name`, errors.name?.message, undefined, true)}
            {...register('name', {
              validate: (v) => (v.trim() ? true : 'Enter a name'),
              maxLength: { value: 200, message: 'Keep the name to 200 characters or fewer' },
            })}
            autoComplete="off"
          />
        </Field>
        <Field id={`${id}-job`} label="Job title">
          <input id={`${id}-job`} {...register('job_title')} autoComplete="off" />
        </Field>
        <Field id={`${id}-email`} label="Email" error={errors.email?.message}>
          <input
            {...fieldAria(`${id}-email`, errors.email?.message)}
            type="email"
            {...register('email', {
              validate: (v) =>
                isEmailOrEmpty(v) || 'Enter an email address, such as name@company.example',
            })}
            autoComplete="off"
          />
        </Field>
        <Field id={`${id}-phone`} label="Phone">
          <input id={`${id}-phone`} type="tel" {...register('phone')} autoComplete="off" />
        </Field>
        <Field id={`${id}-org`} label="Organization" error={errors.organization_id?.message}>
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <RecordPicker
                id={`${id}-org`}
                value={field.value}
                onChange={field.onChange}
                options={orgOptions}
                placeholder="Choose an organization"
                emptyLabel="No organization"
                searchLabel="Search organizations"
                invalid={!!errors.organization_id}
                describedBy={errors.organization_id ? `${id}-org-error` : undefined}
              />
            )}
          />
        </Field>
        <Field id={`${id}-status`} label="Status">
          <select id={`${id}-status`} {...register('status')}>
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-notes`} label="Notes" full>
          <textarea id={`${id}-notes`} {...register('notes')} rows={3} />
        </Field>
      </div>
      <div className="dialog__footer">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}

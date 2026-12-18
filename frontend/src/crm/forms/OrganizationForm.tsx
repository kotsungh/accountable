import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError } from '../../api/client';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, applyServerErrors, fieldAria } from '../../components/Field';
import { useNotify } from '../../lib/notify';
import { useIndustries, useSaveOrganization, type OrganizationInput } from '../api';
import type { Organization } from '../types';

type Values = { name: string; website: string; industry: string; notes: string };

const blank = (value: string) => (value.trim() ? value.trim() : null);

type Editable = Pick<Organization, 'id' | 'name' | 'website' | 'industry' | 'notes'>;

function startingValues(organization?: Editable | null): Values {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  };
}

function toInput(values: Values): OrganizationInput {
  return {
    name: values.name.trim(),
    website: blank(values.website),
    industry: blank(values.industry),
    notes: blank(values.notes),
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Editable | null;
  onSaved?: (id: number) => void;
};

export function OrganizationFormDialog({ open, onOpenChange, organization, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? 'Edit organization' : 'New organization'}
    >
      {open && (
        <OrganizationForm
          organization={organization}
          onDone={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function OrganizationForm({
  organization,
  onDone,
  onSaved,
}: {
  organization?: Props['organization'];
  onDone: () => void;
  onSaved?: (id: number) => void;
}) {
  const id = useId();
  const notify = useNotify();
  const save = useSaveOrganization();
  const industries = useIndustries();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: startingValues(organization) });

  const submit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ id: organization?.id, values: toInput(values) });
      notify.saved('Organization saved');
      onDone();
      onSaved?.(saved.id);
    } catch (error) {
      if (!(
        error instanceof ApiError &&
        applyServerErrors(error.fieldErrors, setError, ['name', 'website', 'industry'])
      ))
        notify.failed(error);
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
        <Field id={`${id}-website`} label="Website" error={errors.website?.message}>
          <input
            {...fieldAria(`${id}-website`, errors.website?.message)}
            {...register('website')}
            placeholder="company.example"
            autoComplete="off"
          />
        </Field>
        <Field id={`${id}-industry`} label="Industry" error={errors.industry?.message}>
          <input
            {...fieldAria(`${id}-industry`, errors.industry?.message)}
            {...register('industry')}
            list={`${id}-industries`}
            autoComplete="off"
          />
          <datalist id={`${id}-industries`}>
            {(industries.data ?? []).map((industry) => (
              <option key={industry} value={industry} />
            ))}
          </datalist>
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

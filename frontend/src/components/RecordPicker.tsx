import * as Popover from '@radix-ui/react-popover';
import { Command, defaultFilter } from 'cmdk';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

export type PickerOption = { id: number; label: string; hint?: string | null; group?: string };

type Props = {
  id: string;
  value: number | null;
  onChange: (value: number | null) => void;
  options: PickerOption[];
  placeholder: string;
  /** The label for "nothing chosen", when the field can be empty, such as "No organization". */
  emptyLabel?: string;
  searchLabel: string;
  invalid?: boolean;
  describedBy?: string;
  onBlur?: () => void;
};

/**
 * Search an option's name and hint only. Each item's value is its record id, which cmdk would
 * otherwise search too, so typing "2" would list every record whose id contains a 2.
 */
function matchKeywords(_value: string, search: string, keywords: string[] = []): number {
  const [label = '', ...rest] = keywords;
  return defaultFilter(label, search, rest);
}

/** A searchable picker: cmdk inside a Radix popover. */
export function RecordPicker({
  id,
  value,
  onChange,
  options,
  placeholder,
  emptyLabel,
  searchLabel,
  invalid,
  describedBy,
  onBlur,
}: Props) {
  const [open, setOpen] = useState(false);
  const popupId = useId();
  const selected = options.find((o) => o.id === value) ?? null;
  const groups = useMemo(() => {
    const byGroup = new Map<string, PickerOption[]>();
    for (const option of options) {
      const key = option.group ?? '';
      byGroup.set(key, [...(byGroup.get(key) ?? []), option]);
    }
    return [...byGroup.entries()];
  }, [options]);

  function choose(next: number | null) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={popupId}
          className="picker__trigger"
          data-empty={selected ? 'false' : 'true'}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-haspopup="dialog"
        >
          <span className="picker__value">
            {selected ? selected.label : (emptyLabel ?? placeholder)}
          </span>
          <ChevronsUpDown size={15} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content id={popupId} className="picker__content" align="start" sideOffset={4}>
          <Command label={searchLabel} filter={matchKeywords}>
            <Command.Input
              placeholder={placeholder.replace(/^Choose/, 'Search for')}
              aria-label={searchLabel}
            />
            <Command.List>
              <Command.Empty>Nothing matches.</Command.Empty>
              {emptyLabel && (
                <Command.Item
                  value="__none__"
                  keywords={[emptyLabel]}
                  onSelect={() => choose(null)}
                >
                  <span>{emptyLabel}</span>
                  {value === null && <Check size={15} aria-hidden="true" />}
                </Command.Item>
              )}
              {groups.map(([group, items]) => (
                <Command.Group key={group || 'all'} heading={group || undefined}>
                  {items.map((option) => (
                    <Command.Item
                      key={option.id}
                      value={`${option.id}`}
                      keywords={[option.label, option.hint ?? '']}
                      onSelect={() => choose(option.id)}
                    >
                      <span>{option.label}</span>
                      <span className="picker__hint">
                        {option.hint}
                        {option.id === value && <Check size={15} aria-hidden="true" />}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

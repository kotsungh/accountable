import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { signOut } from '../auth/session';
import { useMe } from '../auth/useMe';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '../lib/theme';

const THEMES: { choice: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { choice: 'light', label: 'Light', Icon: Sun },
  { choice: 'dark', label: 'Dark', Icon: Moon },
  { choice: 'system', label: 'System', Icon: Monitor },
];

/**
 * The signed-in person's initials, opening a menu with their name and email, the theme and
 * signing out. Radix gives it the menu button's keyboard, and sends focus back to the initials
 * when it closes.
 */
export function UserMenu() {
  const me = useMe();
  const choice = useThemeChoice();
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="initials"
          aria-label={me ? `Account menu, ${me.name}` : 'Account menu'}
          title={me?.name}
        >
          <span aria-hidden="true">{me?.initials}</span>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu user-menu" align="end" sideOffset={8}>
          {me && (
            <div className="user-menu__who">
              <p className="user-menu__name">{me.name}</p>
              <p className="user-menu__email">{me.email}</p>
            </div>
          )}
          <DropdownMenu.Separator className="menu__separator" />
          <DropdownMenu.Label className="menu__label">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={choice}
            onValueChange={(value) => setThemeChoice(value as ThemeChoice)}
          >
            {THEMES.map(({ choice: value, label, Icon }) => (
              <DropdownMenu.RadioItem key={value} value={value} className="menu__item">
                <Icon size={15} aria-hidden="true" />
                {label}
                <DropdownMenu.ItemIndicator className="user-menu__tick">
                  <Check size={15} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="menu__separator" />
          <DropdownMenu.Item className="menu__item" onSelect={() => void signOut()}>
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

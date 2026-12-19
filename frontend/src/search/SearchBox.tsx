import { Building2, Handshake, Search, UserRound } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { useNavigate } from 'react-router';
import { ServerUnreachableError } from '../api/client';
import { SHORTEST_SEARCH, useSearch } from './api';
import { groupsOf, matchCount, splitAtMatch, type Group, type Kind, type Match } from './results';
import './search.css';

/** The pause after the last key before searching, so typing a word sends one request. */
export const SEARCH_PAUSE_MS = 200;

const KIND_ICONS: Record<Kind, typeof Building2> = {
  organization: Building2,
  contact: UserRound,
  deal: Handshake,
};

const FAILED = "Search isn't working right now. Try again.";

type SearchState = 'searching' | 'failed' | 'answered';

function stateOf(search: ReturnType<typeof useSearch>): SearchState {
  if (search.isError) return 'failed';
  return search.data ? 'answered' : 'searching';
}

/** What screen readers hear once a search answers: "17 matches", or that it failed. */
function announcement(state: SearchState, groups: Group[]): string {
  if (state === 'failed') return FAILED;
  return state === 'answered' ? matchCount(groups) : '';
}

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** `/` anywhere outside a text field or a dialog puts focus in the box. */
function useSlashToFocus(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (isTextField(target)) return;
      if (target instanceof Element && target.closest('[role="dialog"]')) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [input]);
}

/** The next match's key, moving `step` places and wrapping at either end. */
function stepFrom(matches: Match[], activeKey: string | null, step: 1 | -1): string | null {
  if (matches.length === 0) return null;
  const at = matches.findIndex((m) => m.key === activeKey);
  const start = at < 0 ? (step === 1 ? -1 : 0) : at;
  return matches[(start + step + matches.length) % matches.length].key;
}

/**
 * The search box in the top band, following the ARIA combobox pattern: from the second
 * character, a list of matching organizations, contacts and deals, grouped by kind.
 */
export function SearchBox() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const search = useSearch(useSettled(text, SEARCH_PAUSE_MS));
  useSlashToFocus(input);

  const unreachable = search.error instanceof ServerUnreachableError;
  const showList = open && text.trim().length >= SHORTEST_SEARCH && !unreachable;
  const state = stateOf(search);
  const groups = state === 'answered' && search.data ? groupsOf(search.data) : [];
  const matches = groups.flatMap((group) => group.matches);
  const active = matches.find((m) => m.key === activeKey);
  const optionId = (match: Match) => `${listId}-${match.key}`;

  function openMatch(match: Match) {
    navigate(match.to);
    setText('');
    setOpen(false);
    setActiveKey(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveKey(stepFrom(matches, activeKey, event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter' && showList && active) {
      event.preventDefault();
      openMatch(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (showList) setOpen(false);
      else setText('');
    }
  }

  return (
    <div className="top-search">
      <Search className="top-search__icon" size={16} aria-hidden="true" />
      <input
        ref={input}
        className="top-search__input"
        type="search"
        role="combobox"
        placeholder="Search"
        aria-label="Search organizations, contacts and deals"
        aria-autocomplete="list"
        aria-expanded={showList && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={showList && active ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActiveKey(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <SearchPopup
          listId={listId}
          text={text.trim()}
          groups={groups}
          state={state}
          activeKey={activeKey}
          optionId={optionId}
          onOpen={openMatch}
          onPoint={setActiveKey}
        />
      )}
      <div className="visually-hidden" role="status">
        {showList && announcement(state, groups)}
      </div>
    </div>
  );
}

type PopupProps = {
  listId: string;
  text: string;
  groups: Group[];
  state: SearchState;
  activeKey: string | null;
  optionId: (match: Match) => string;
  onOpen: (match: Match) => void;
  onPoint: (key: string) => void;
};

function SearchPopup({ listId, text, groups, state, ...optionProps }: PopupProps) {
  // A press inside the list keeps focus in the box, so the list stays open for the click.
  const keepFocus = (event: MouseEvent) => event.preventDefault();
  return (
    <div className="top-search__popup" onMouseDown={keepFocus} role="presentation">
      {state === 'searching' && <p className="top-search__message">Searching…</p>}
      {state === 'failed' && <p className="top-search__message">{FAILED}</p>}
      {state === 'answered' && groups.length === 0 && (
        <p className="top-search__message">No organizations, contacts or deals match "{text}".</p>
      )}
      {state === 'answered' && groups.length > 0 && (
        <div id={listId} role="listbox" aria-label="Search results" className="top-search__list">
          {groups.map((group) => (
            <div key={group.kind} role="group" aria-labelledby={`${listId}-${group.kind}`}>
              <div
                id={`${listId}-${group.kind}`}
                className="top-search__heading"
                role="presentation"
              >
                {group.heading}, {group.total.toLocaleString('en-US')}
              </div>
              {group.matches.map((match) => (
                <SearchOption key={match.key} match={match} text={text} {...optionProps} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type OptionProps = Omit<PopupProps, 'listId' | 'groups' | 'state'> & { match: Match };

function SearchOption({ match, text, activeKey, optionId, onOpen, onPoint }: OptionProps) {
  const Icon = KIND_ICONS[match.kind];
  const [before, hit, after] = splitAtMatch(match.name, text);
  return (
    <div
      id={optionId(match)}
      role="option"
      tabIndex={-1}
      aria-selected={match.key === activeKey}
      className="top-search__option"
      onClick={() => onOpen(match)}
      onKeyDown={(event) => event.key === 'Enter' && onOpen(match)}
      onMouseMove={() => onPoint(match.key)}
    >
      <Icon className="top-search__kind" size={16} aria-hidden="true" />
      <span className="top-search__text">
        <span className="top-search__name">
          {before}
          {hit && <strong>{hit}</strong>}
          {after}
        </span>
        {match.detail && <span className="top-search__detail">{match.detail}</span>}
      </span>
    </div>
  );
}

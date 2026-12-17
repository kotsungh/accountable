import { useEffect } from 'react';

/** The browser tab's title: "Contacts · Accountable". */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : 'Accountable';
  }, [title]);
}

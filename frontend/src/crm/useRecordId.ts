import { useParams } from 'react-router';

/** The record's id from the address, or NaN if it isn't a number. */
export function useRecordId(): number {
  const { id } = useParams();
  return id && /^\d+$/.test(id) ? Number(id) : NaN;
}

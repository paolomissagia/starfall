import { useWindowDimensions } from 'react-native';

/** Short screens (e.g. square-ish phones, or a phone with the keyboard open on web) get tighter layouts. */
export function useCompact(): boolean {
  return useWindowDimensions().height < 640;
}

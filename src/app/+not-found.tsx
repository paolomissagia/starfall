import { Redirect } from 'expo-router';

/** An address that doesn't exist leads home, like one of a deck that doesn't. */
export default function NotFound() {
  return <Redirect href="/" />;
}

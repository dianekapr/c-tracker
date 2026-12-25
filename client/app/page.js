import { redirect } from 'next/navigation';

// The collection is the front page until the dashboard arrives in Phase 6.
export default function Home() {
  redirect('/collection');
}

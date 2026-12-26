import AuthCard from '@/features/auth/AuthCard';

export const metadata = { title: 'Sign in · Collection Archive' };

// Why a Google sign-in came back here.
const NOTICES = {
  google_link: 'That email already has an account. Sign in with your password once to connect Google.',
  google_taken: 'That email is already connected to a different Google account.',
  google_unverified: 'Google has not verified that email address.',
  google_failed: 'Google sign-in did not finish. Please try again.',
};

export default async function LoginPage({ searchParams }) {
  const { error } = await searchParams;
  return (
    <AuthCard
      mode="login"
      notice={Object.hasOwn(NOTICES, error) ? NOTICES[error] : undefined}
      label="Members only"
      title="Sign in"
      question="New here?"
      link={{ href: '/register', label: 'Sign up' }}
    />
  );
}

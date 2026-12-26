import AuthCard from '@/features/auth/AuthCard';

export const metadata = { title: 'Sign in · Collection Archive' };

export default function LoginPage() {
  return (
    <AuthCard
      mode="login"
      label="Members only"
      title="Sign in"
      question="New here?"
      link={{ href: '/register', label: 'Sign up' }}
    />
  );
}

import AuthCard from '@/features/auth/AuthCard';

export const metadata = { title: 'Sign up · Collection Archive' };

export default function RegisterPage() {
  return (
    <AuthCard
      mode="register"
      label="Start your own archive"
      title="Sign up"
      question="Already have an account?"
      link={{ href: '/login', label: 'Sign in' }}
    />
  );
}

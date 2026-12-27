import AuthCard from '@/features/auth/AuthCard';
import { pageTitle } from '@/lib/i18n/server';

export const generateMetadata = () => pageTitle('Sign up');

export default function RegisterPage() {
  return (
    <AuthCard
      mode="register"
      title="Sign up"
      question="Already have an account?"
      link={{ href: '/login', label: 'Sign in' }}
    />
  );
}

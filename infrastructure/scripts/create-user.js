// Creates an account. There is no public sign-up.
// Usage: npm run user:create
import { createDb } from '@archive/shared/db';
import { createUser } from '@archive/shared/users';
import { createPrompt } from './prompt.js';

const { ask, close } = createPrompt();

const db = createDb(process.env.DATABASE_URL);
try {
  const email = await ask('Email: ');
  const password = await ask('Password (7+ characters with A-Z, a-z, 0-9; hidden): ', { hidden: true });
  if (password !== (await ask('Repeat password: ', { hidden: true }))) {
    throw new Error('Passwords do not match');
  }
  const user = await createUser(db, { email, password });
  console.log(`Account created for ${user.email}`);
} catch (error) {
  console.error(error.code === 'P2002' ? 'That email already has an account' : error.message);
  process.exitCode = 1;
} finally {
  close();
  await db.$disconnect();
}

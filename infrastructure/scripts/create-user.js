// Creates an account. There is no public sign-up.
// Usage: npm run user:create
import { createInterface } from 'node:readline';
import { createDb } from '@archive/shared/db';
import { createUser } from '@archive/shared/users';

let muted = false;
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (text) => !muted && write(text);

const lines = rl[Symbol.asyncIterator]();
async function ask(question, { hidden = false } = {}) {
  process.stdout.write(question);
  muted = hidden;
  const { value = '' } = await lines.next();
  muted = false;
  if (hidden) process.stdout.write('\n');
  return value;
}

const db = createDb(process.env.DATABASE_URL);
try {
  const email = await ask('Email: ');
  const password = await ask('Password (12+ characters, hidden): ', { hidden: true });
  if (password !== (await ask('Repeat password: ', { hidden: true }))) {
    throw new Error('Passwords do not match');
  }
  const user = await createUser(db, { email, password });
  console.log(`Account created for ${user.email}`);
} catch (error) {
  console.error(error.code === 'P2002' ? 'That email already has an account' : error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await db.$disconnect();
}

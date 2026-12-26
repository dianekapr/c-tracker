import { createInterface } from 'node:readline';

// Terminal questions, with optional hidden input for passwords.
export function createPrompt() {
  let muted = false;
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdin.isTTY,
  });
  const write = rl._writeToOutput?.bind(rl);
  if (write) rl._writeToOutput = (text) => !muted && write(text);
  const lines = rl[Symbol.asyncIterator]();

  return {
    async ask(question, { hidden = false } = {}) {
      process.stdout.write(question);
      muted = hidden;
      const { value = '' } = await lines.next();
      muted = false;
      if (hidden) process.stdout.write('\n');
      return value;
    },
    close: () => rl.close(),
  };
}

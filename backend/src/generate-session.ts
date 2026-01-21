import { TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions/index.js';
import * as readline from 'readline';

const apiId = parseInt(process.env.TELEGRAM_API_ID || '');
const apiHash = process.env.TELEGRAM_API_HASH || '';

if (!apiId || !apiHash) {
  console.error('Please set TELEGRAM_API_ID and TELEGRAM_API_HASH environment variables');
  console.error('You can get these from https://my.telegram.org');
  process.exit(1);
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log('Telegram Session Generator');
  console.log('==========================\n');

  const stringSession = new StringSession('');
  const client = new TelegramClient(stringSession, apiId, apiHash, {
    connectionRetries: 5,
  });

  await client.start({
    phoneNumber: async () => await question('Enter your phone number: '),
    password: async () => await question('Enter your 2FA password (if any): '),
    phoneCode: async () => await question('Enter the code you received: '),
    onError: (err) => console.error(err),
  });

  console.log('\n✅ Successfully logged in!\n');
  console.log('Your session string (add this to .env as TELEGRAM_STRING_SESSION):');
  console.log('─'.repeat(60));
  console.log(client.session.save());
  console.log('─'.repeat(60));

  await client.disconnect();
  rl.close();
}

main().catch(console.error);

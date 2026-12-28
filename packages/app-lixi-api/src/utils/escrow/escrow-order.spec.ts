import {
  MISSING_TELEGRAM_USERNAME_LABEL,
  escapeTelegramMarkdown,
  escapeTelegramMarkdownText,
  escrowAccountLabel,
  missingTelegramChatMessage
} from './escrow-order';

describe('escapeTelegramMarkdown', () => {
  it('uses a label when the username is missing', () => {
    expect(escapeTelegramMarkdown(null)).toBe(MISSING_TELEGRAM_USERNAME_LABEL);
    expect(escapeTelegramMarkdown(undefined)).toBe(MISSING_TELEGRAM_USERNAME_LABEL);
    expect(escapeTelegramMarkdown('   ')).toBe(MISSING_TELEGRAM_USERNAME_LABEL);
  });

  it('escapes Telegram Markdown characters', () => {
    expect(escapeTelegramMarkdown('@user_name')).toBe('@user\\_name');
    expect(escapeTelegramMarkdown('a.b-c')).toBe('a.b-c');
    expect(escapeTelegramMarkdown('user`name')).toBe('user\\`name');
  });

  it('leaves a plain username unchanged', () => {
    expect(escapeTelegramMarkdown('@localecash')).toBe('@localecash');
  });
});

describe('escrowAccountLabel', () => {
  it('uses the anonymous LocalEcash name when the Telegram username is missing', () => {
    expect(
      escrowAccountLabel({
        telegramUsername: null,
        anonymousUsernameLocalecash: 'LocalUser-100001'
      })
    ).toBe('LocalUser-100001');
  });

  it('prefers the Telegram username', () => {
    expect(
      escrowAccountLabel({
        telegramUsername: '@localecash',
        anonymousUsernameLocalecash: 'LocalUser-100001'
      })
    ).toBe('@localecash');
  });
});

describe('escapeTelegramMarkdownText', () => {
  it('escapes a markdown link in an order message', () => {
    expect(escapeTelegramMarkdownText('[docs](https://example.test)')).toBe('\\[docs\\](https://example.test)');
    expect(escapeTelegramMarkdownText('pay `now`')).toBe('pay \\`now\\`');
  });
});

describe('missingTelegramChatMessage', () => {
  it('names the party that cannot be reached', () => {
    expect(missingTelegramChatMessage('buyer')).toContain('The buyer');
    expect(missingTelegramChatMessage('seller')).toContain('The seller');
    expect(missingTelegramChatMessage('person')).toContain('This person');
  });
});

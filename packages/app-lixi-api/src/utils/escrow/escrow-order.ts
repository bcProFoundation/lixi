/** Telegram legacy Markdown characters that must be escaped in usernames. */
const TELEGRAM_MARKDOWN_SPECIAL = /([|{}\[\]*_~#+>!=\-.])/g;
/** Message text also needs parentheses escaped so a markdown link cannot render. */
const TELEGRAM_MARKDOWN_TEXT_SPECIAL = /([|{}\[\]()*_~#+>!=\-.])/g;

export const MISSING_TELEGRAM_USERNAME_LABEL = 'no Telegram username';

/**
 * Escape a Telegram username for legacy Markdown.
 * A missing username must not throw: some accounts never linked Telegram.
 */
export function escapeTelegramMarkdown(username: string | null | undefined): string {
  const value = username?.trim();
  if (!value) return MISSING_TELEGRAM_USERNAME_LABEL;
  return value.replace(TELEGRAM_MARKDOWN_SPECIAL, '\\$1');
}

/** Escape offer or order text before it is inserted into a Telegram Markdown message. */
export function escapeTelegramMarkdownText(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(TELEGRAM_MARKDOWN_TEXT_SPECIAL, '\\$1');
}

/** Prefer the Telegram username, then the LocalEcash anonymous name. */
export function escrowAccountLabel(
  account?: {
    telegramUsername?: string | null;
    anonymousUsernameLocalecash?: string | null;
  } | null
): string {
  const telegramUsername = account?.telegramUsername?.trim();
  if (telegramUsername) return escapeTelegramMarkdown(telegramUsername);
  const anonymousUsername = account?.anonymousUsernameLocalecash?.trim();
  if (anonymousUsername) return escapeTelegramMarkdown(anonymousUsername);
  return MISSING_TELEGRAM_USERNAME_LABEL;
}

export function missingTelegramChatMessage(role: 'buyer' | 'seller' | 'person'): string {
  const who = role === 'person' ? 'This person' : `The ${role}`;
  return `${who} has no Telegram account linked, so a chat request cannot be delivered.`;
}

export function generateInlineKeyboard(url: string, miniAppEnabled: string | undefined) {
  const isMiniAppEnabled: boolean = miniAppEnabled === 'true';
  return [[isMiniAppEnabled ? { text: 'Open Mini App', web_app: { url } } : { text: 'Open Web App', url }]];
}

// Helper function with type safety
export function toHexOrNull(buffer: Buffer | null | undefined): string | null {
  return buffer ? buffer.toString('hex') : null;
}

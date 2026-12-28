import { DynamicModule, Module } from '@nestjs/common';

/**
 * ErrorNotificationBotModule - Deprecated no-op compatibility module.
 * Error notifications share the single global bot registered by LocalEcashBotModule
 * (via nestjs-telegraf's @Global() TelegrafCoreModule when TELEGRAM_LOCAL_ECASH_BOT_TOKEN
 * is set, or LocalEcashBotModule's global noop provider when unset).
 * Registering a second TelegrafModule.forRootAsync() with the same token causes duplicate
 * Telegram getUpdates polling (409 Conflict).
 */
@Module({})
export class ErrorNotificationBotModule {
  public static forRootAsync(): DynamicModule {
    return {
      module: ErrorNotificationBotModule,
      imports: [],
      providers: [],
      exports: []
    };
  }
}

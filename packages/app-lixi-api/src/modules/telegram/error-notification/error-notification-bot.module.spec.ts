import { Controller, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { Test } from '@nestjs/testing';
import { I18nService } from 'nestjs-i18n';
import { TelegrafModule, getBotToken } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { PrismaService } from '../../prisma/prisma.service';
import { FiatRateService } from '../../escrow/fiat-currency-rate/fiat-rate.service';

jest.mock('../local-ecash/local-ecash-bot.update', () => {
  @Injectable()
  class LocalEcashBotUpdate {}
  return { LocalEcashBotUpdate };
});

jest.mock('../local-ecash/local-ecash-bot.controller', () => {
  @Controller()
  class TelegramBotController {}
  return { TelegramBotController };
});

jest.mock('../local-ecash/local-ecash-cache.service', () => {
  @Injectable()
  class LocalEcashCacheService {}
  return { LocalEcashCacheService };
});

const originalBotToken = process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN;
const originalBotName = process.env.TELEGRAM_LOCAL_ECASH_BOT_NAME;
const TEST_BOT_NAME = 'LocaleCashBot';

process.env.TELEGRAM_LOCAL_ECASH_BOT_NAME = TEST_BOT_NAME;

// Loaded after setting TELEGRAM_LOCAL_ECASH_BOT_NAME so the module-level constant
// and @InjectBot(TELEGRAM_LOCAL_ECASH_BOT_NAME) decorator capture TEST_BOT_NAME.
const { ErrorNotificationBotModule } = require('./error-notification-bot.module');
const { LocalEcashBotModule } = require('../local-ecash/local-ecash-bot.module');
const { FiatCurrencyRateResolver } = require('../../escrow/fiat-currency-rate/fiat-currency-rate.resolver');

describe('ErrorNotificationBotModule', () => {
  let launchSpy: jest.SpyInstance;
  let stopSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env.TELEGRAM_LOCAL_ECASH_BOT_NAME = TEST_BOT_NAME;
    launchSpy = jest.spyOn(Telegraf.prototype, 'launch').mockResolvedValue(undefined as never);
    stopSpy = jest.spyOn(Telegraf.prototype, 'stop').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalBotToken === undefined) {
      delete process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN;
    } else {
      process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN = originalBotToken;
    }
  });

  afterAll(() => {
    if (originalBotName === undefined) {
      delete process.env.TELEGRAM_LOCAL_ECASH_BOT_NAME;
    } else {
      process.env.TELEGRAM_LOCAL_ECASH_BOT_NAME = originalBotName;
    }
  });

  function createEscrowLikeFeatureModule() {
    @Module({
      providers: [
        FiatCurrencyRateResolver,
        {
          provide: Logger,
          useValue: { log: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() }
        },
        { provide: PrismaService, useValue: {} },
        { provide: I18nService, useValue: { t: jest.fn() } },
        { provide: HttpService, useValue: {} },
        { provide: FiatRateService, useValue: { isNewProviderEnabled: () => false, isConfigured: () => false } }
      ],
      exports: [FiatCurrencyRateResolver]
    })
    class EscrowLikeFeatureModule {}

    return EscrowLikeFeatureModule;
  }

  it('does not register a TelegrafModule instance when TELEGRAM_LOCAL_ECASH_BOT_TOKEN is set', () => {
    process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN = '123456:test-token';
    const forRootAsyncSpy = jest.spyOn(TelegrafModule, 'forRootAsync');

    const dynamicModule = ErrorNotificationBotModule.forRootAsync();

    expect(forRootAsyncSpy).not.toHaveBeenCalled();
    expect(dynamicModule.module).toBe(ErrorNotificationBotModule);
    expect(dynamicModule.imports).toEqual([]);
  });

  it('registers only one TelegrafModule via LocalEcashBotModule and resolves the shared bot in FiatCurrencyRateResolver when token is set', async () => {
    process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN = '123456:test-token';
    const forRootAsyncSpy = jest.spyOn(TelegrafModule, 'forRootAsync');
    const EscrowLikeFeatureModule = createEscrowLikeFeatureModule();

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ErrorNotificationBotModule.forRootAsync(),
        EscrowLikeFeatureModule,
        LocalEcashBotModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => ({
            local_ecash: {
              token: configService.get<string>('TELEGRAM_LOCAL_ECASH_BOT_TOKEN')!
            }
          })
        })
      ]
    }).compile();

    try {
      expect(forRootAsyncSpy).toHaveBeenCalledTimes(1);
      expect(launchSpy).toHaveBeenCalledTimes(1);

      const sharedBot = moduleRef.get<Telegraf>(getBotToken(TEST_BOT_NAME));
      const resolver = moduleRef.get(FiatCurrencyRateResolver);

      expect(sharedBot).toBeInstanceOf(Telegraf);
      expect((resolver as any).notificationBot).toBe(sharedBot);
    } finally {
      await moduleRef.close();
      expect(stopSpy).toHaveBeenCalledTimes(1);
    }
  });

  it('resolves the global noop bot in FiatCurrencyRateResolver when TELEGRAM_LOCAL_ECASH_BOT_TOKEN is unset', async () => {
    delete process.env.TELEGRAM_LOCAL_ECASH_BOT_TOKEN;
    const forRootAsyncSpy = jest.spyOn(TelegrafModule, 'forRootAsync');
    const EscrowLikeFeatureModule = createEscrowLikeFeatureModule();

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ErrorNotificationBotModule.forRootAsync(),
        EscrowLikeFeatureModule,
        LocalEcashBotModule.forRootAsync({
          inject: [ConfigService],
          useFactory: () => ({})
        })
      ]
    }).compile();

    try {
      expect(forRootAsyncSpy).not.toHaveBeenCalled();
      expect(launchSpy).not.toHaveBeenCalled();

      const sharedBot = moduleRef.get(getBotToken(TEST_BOT_NAME));
      const resolver = moduleRef.get(FiatCurrencyRateResolver);

      expect(sharedBot).toBeDefined();
      expect((resolver as any).notificationBot).toBe(sharedBot);
    } finally {
      await moduleRef.close();
    }
  });
});

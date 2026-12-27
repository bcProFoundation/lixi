const GOODS_SERVICES_PAYMENT_METHOD_ID = 5;
const RATE_TOLERANCE = 0.05;
/** Upper bound for the funding and withdraw fees the client subtracts from a sell amount. */
const MAX_SELL_FEE_XEC = 40;
const MIN_ORDER_XEC = 5.46;

export type FiatRateRow = {
  coin?: string | null;
  rate?: number | null;
  rates?: Array<{ rate?: number | null }> | null;
};

export type FiatRateGroup = {
  currency?: string | null;
  fiatRates?: FiatRateRow[] | null;
};

export type EscrowOfferQuote = {
  type?: string | null;
  marginPercentage?: number | null;
  localCurrency?: string | null;
  coinPayment?: string | null;
  coinOthers?: string | null;
  priceCoinOthers?: number | null;
  priceGoodsServices?: number | null;
  tickerPriceGoodsServices?: string | null;
  offerCategory?: string | null;
  orderLimitMin?: number | null;
  orderLimitMax?: number | null;
  paymentMethods?: Array<{ paymentMethodId?: number | null }> | null;
};

function upper(value?: string | null): string {
  return (value ?? '').trim().toUpperCase();
}

function readRate(row?: FiatRateRow | null): number {
  if (!row) return 0;
  if (typeof row.rate === 'number' && row.rate > 0) return row.rate;
  const nested = row.rates?.[0]?.rate;
  return typeof nested === 'number' && nested > 0 ? nested : 0;
}

function findGroup(rates: FiatRateGroup[], currency: string): FiatRateGroup | undefined {
  return rates.find(group => upper(group.currency) === currency);
}

function findRow(group: FiatRateGroup | undefined, coin: string): FiatRateRow | undefined {
  return group?.fiatRates?.find(row => upper(row.coin) === coin);
}

/** Fiat units per 1 XEC, from the XEC group or the fiat group's XEC row. */
export function fiatPerXec(rates: FiatRateGroup[], fiat: string): number | null {
  const code = upper(fiat);
  if (!code || code === 'XEC') return 1;
  const fromXecGroup = readRate(findRow(findGroup(rates, 'XEC'), code));
  if (fromXecGroup > 0) return fromXecGroup;
  const fromFiatGroup = readRate(findRow(findGroup(rates, code), 'XEC'));
  return fromFiatGroup > 0 ? fromFiatGroup : null;
}

export function xecPerFiat(rates: FiatRateGroup[], fiat: string): number | null {
  const perXec = fiatPerXec(rates, fiat);
  return perXec && perXec > 0 ? 1 / perXec : null;
}

function xecPerCoin(rates: FiatRateGroup[], coin: string, localCurrency: string): number | null {
  const symbol = upper(coin);
  if (!symbol || symbol === 'XEC') return 1;
  const fiat = upper(localCurrency) || 'USD';
  const group = findGroup(rates, fiat) ?? findGroup(rates, 'USD');
  const fiatPerOneXec = readRate(findRow(group, 'XEC')) || fiatPerXec(rates, fiat) || 0;
  const fiatPerOneCoin = readRate(findRow(group, symbol));
  if (fiatPerOneXec > 0 && fiatPerOneCoin > 0) return fiatPerOneCoin / fiatPerOneXec;
  return null;
}

function isGoodsOffer(offer: EscrowOfferQuote): boolean {
  if (offer.offerCategory === 'GOODS_SERVICES') return true;
  if (offer.offerCategory === 'XEC_TRADING') return false;
  return Boolean(offer.paymentMethods?.some(method => method.paymentMethodId === GOODS_SERVICES_PAYMENT_METHOD_ID));
}

/** Pure XEC trading and XEC-priced goods do not need an exchange rate. */
export function offerNeedsFiatRates(offer: EscrowOfferQuote): boolean {
  if (isGoodsOffer(offer)) {
    const ticker = upper(offer.tickerPriceGoodsServices) || 'XEC';
    return ticker !== 'XEC';
  }
  const coinPayment = upper(offer.coinPayment) || 'XEC';
  const localCurrency = upper(offer.localCurrency);
  if (coinPayment === 'XEC' && (!localCurrency || localCurrency === 'XEC')) return false;
  return true;
}

function withinLimits(offer: EscrowOfferQuote, enteredAmount: number): void {
  const min = offer.orderLimitMin ?? 0;
  const max = offer.orderLimitMax ?? 0;
  if (min > 0 && enteredAmount < min) {
    throw new Error(`Order amount must be at least ${min}`);
  }
  if (max > 0 && enteredAmount > max) {
    throw new Error(`Order amount must be at most ${max}`);
  }
}

function grossXecForOffer(
  offer: EscrowOfferQuote,
  enteredAmount: number,
  rates: FiatRateGroup[]
): { grossXec: number; price: string; goods: boolean } {
  if (isGoodsOffer(offer)) {
    const unitPrice = offer.priceGoodsServices ?? 0;
    if (!(unitPrice > 0)) throw new Error('Goods offer price is missing');
    const ticker = upper(offer.tickerPriceGoodsServices) || 'XEC';
    const xecPerUnit = ticker === 'XEC' ? unitPrice : unitPrice * (xecPerFiat(rates, ticker) ?? 0);
    if (!(xecPerUnit > 0)) throw new Error('Fiat rates are unavailable for this offer');
    const grossXec = enteredAmount * xecPerUnit;
    return {
      grossXec,
      goods: true,
      price: `${(Math.round(xecPerUnit * 100) / 100).toLocaleString('en-US')} XEC / unit`
    };
  }

  const coinPayment = upper(offer.coinPayment) || 'XEC';
  const localCurrency = upper(offer.localCurrency);
  let xecForEnteredUnit = 0;
  let priceUnit = localCurrency || coinPayment;

  if (coinPayment === 'OTHERS') {
    const usdPrice = offer.priceCoinOthers ?? 0;
    const xecPerUsd = xecPerFiat(rates, 'USD');
    if (!(usdPrice > 0) || !xecPerUsd) throw new Error('Fiat rates are unavailable for this offer');
    xecForEnteredUnit = usdPrice * xecPerUsd;
    priceUnit = upper(offer.coinOthers) || 'OTHERS';
  } else if (coinPayment === 'XEC' && (!localCurrency || localCurrency === 'XEC')) {
    xecForEnteredUnit = 1;
    priceUnit = 'XEC';
  } else if (coinPayment === 'XEC' || coinPayment === 'USD') {
    const fiat =
      localCurrency && localCurrency !== 'XEC' ? localCurrency : coinPayment === 'USD' ? 'USD' : localCurrency;
    const rate = fiat ? xecPerFiat(rates, fiat) : null;
    if (!rate) throw new Error('Fiat rates are unavailable for this offer');
    xecForEnteredUnit = rate;
    priceUnit = fiat;
  } else {
    const rate = xecPerCoin(rates, coinPayment, localCurrency || 'USD');
    if (!rate) throw new Error('Fiat rates are unavailable for this offer');
    xecForEnteredUnit = rate;
    priceUnit = coinPayment;
  }

  const grossXec = enteredAmount * xecForEnteredUnit;
  const margin = offer.marginPercentage ?? 0;
  const perMillion = xecForEnteredUnit > 0 ? 1_000_000 / xecForEnteredUnit : 0;
  const priced = offer.type === 'BUY' ? perMillion / (1 + margin / 100 || 1) : perMillion * (1 + margin / 100);
  return {
    grossXec,
    goods: false,
    price: `${priced.toLocaleString('en-US', { maximumFractionDigits: 5 })} ${priceUnit} / 1M XEC`
  };
}

/**
 * Reject an order whose XEC amount does not match the offer price.
 * The client builds the escrow contract, so the server checks the quote and keeps its own price text.
 */
export function assertEscrowOrderQuote(input: {
  offer: EscrowOfferQuote;
  amount: number;
  amountCoinOrCurrency: number;
  rates: FiatRateGroup[] | null;
}): string {
  const enteredAmount = input.amountCoinOrCurrency;
  const amount = input.amount;
  if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
    throw new Error('Order amount must be greater than 0');
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Order XEC amount must be greater than 0');
  }

  withinLimits(input.offer, enteredAmount);

  const quote = grossXecForOffer(input.offer, enteredAmount, input.rates ?? []);
  const margin = (input.offer.marginPercentage ?? 0) / 100;
  const isBuy = input.offer.type === 'BUY';
  const expected = quote.goods ? quote.grossXec : isBuy ? quote.grossXec * (1 + margin) : quote.grossXec * (1 - margin);

  if (!(expected > 0)) throw new Error('Order amount does not match the offer price');

  const sellFeeAllowance = !quote.goods && !isBuy ? MAX_SELL_FEE_XEC : 0;
  const max = expected * (1 + RATE_TOLERANCE);
  const min = Math.max(MIN_ORDER_XEC, expected * (1 - RATE_TOLERANCE) - sellFeeAllowance);

  if (amount < min || amount > max) {
    throw new Error('Order amount does not match the offer price');
  }

  return quote.price;
}

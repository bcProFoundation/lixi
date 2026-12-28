import { assertEscrowOrderQuote, offerNeedsFiatRates } from './escrow-order-amount';

const gbpRates = [
  {
    currency: 'XEC',
    fiatRates: [{ coin: 'GBP', rate: 1 / 277137 }]
  }
];

const sellOffer = {
  type: 'SELL',
  marginPercentage: 1,
  localCurrency: 'GBP',
  coinPayment: null,
  orderLimitMin: 1,
  orderLimitMax: 111
};

describe('assertEscrowOrderQuote', () => {
  it('rejects a fiat order saved as the same number of XEC', () => {
    expect(() =>
      assertEscrowOrderQuote({
        offer: sellOffer,
        amount: 111,
        amountCoinOrCurrency: 111,
        rates: gbpRates
      })
    ).toThrow('Order amount does not match the offer price');
  });

  it('accepts a sell order converted from GBP and reduced by margin and fees', () => {
    const gross = 111 * 277137;
    const amount = gross * 0.99 - 20;
    const price = assertEscrowOrderQuote({
      offer: sellOffer,
      amount,
      amountCoinOrCurrency: 111,
      rates: gbpRates
    });
    expect(price).toContain('GBP / 1M XEC');
  });

  it('rejects an amount outside the offer limit', () => {
    expect(() =>
      assertEscrowOrderQuote({
        offer: sellOffer,
        amount: 200 * 277137,
        amountCoinOrCurrency: 200,
        rates: gbpRates
      })
    ).toThrow('Order amount must be at most 111');
  });

  it('accepts a pure XEC sell order after margin and fees', () => {
    const price = assertEscrowOrderQuote({
      offer: {
        type: 'SELL',
        marginPercentage: 1,
        localCurrency: 'XEC',
        orderLimitMin: 10,
        orderLimitMax: 1000
      },
      amount: 100 * 0.99 - 8,
      amountCoinOrCurrency: 100,
      rates: []
    });
    expect(price).toContain('XEC / 1M XEC');
  });

  it('accepts a buy order converted from GBP and increased by margin', () => {
    const gross = 50 * 277137;
    const amount = gross * 1.01;
    const price = assertEscrowOrderQuote({
      offer: {
        type: 'BUY',
        marginPercentage: 1,
        localCurrency: 'GBP',
        orderLimitMin: 1,
        orderLimitMax: 111
      },
      amount,
      amountCoinOrCurrency: 50,
      rates: gbpRates
    });
    expect(price).toContain('GBP / 1M XEC');
  });

  it('accepts a goods order priced in GBP', () => {
    const price = assertEscrowOrderQuote({
      offer: {
        type: 'SELL',
        offerCategory: 'GOODS_SERVICES',
        priceGoodsServices: 10,
        tickerPriceGoodsServices: 'GBP',
        orderLimitMin: 1,
        orderLimitMax: 5
      },
      amount: 2 * 10 * 277137,
      amountCoinOrCurrency: 2,
      rates: gbpRates
    });
    expect(price).toContain('XEC / unit');
  });

  it('rejects a buy amount far above the margined quote', () => {
    expect(() =>
      assertEscrowOrderQuote({
        offer: {
          type: 'BUY',
          marginPercentage: 1,
          localCurrency: 'XEC',
          orderLimitMin: 10,
          orderLimitMax: 1000
        },
        amount: 100,
        amountCoinOrCurrency: 10,
        rates: []
      })
    ).toThrow('Order amount does not match the offer price');
  });

  it('does not need fiat rates for a pure XEC offer', () => {
    expect(
      offerNeedsFiatRates({
        type: 'SELL',
        localCurrency: 'XEC',
        coinPayment: 'XEC'
      })
    ).toBe(false);
    expect(offerNeedsFiatRates(sellOffer)).toBe(true);
  });
});

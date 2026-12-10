import { expect } from 'chai';
import { describe, it } from 'mocha';

import { MeanSpawnSeconds } from '../../src/Cache/PriceAndIncome/GoldenCookieIncome.js';

describe('MeanSpawnSeconds', () => {
  it('Base golden cookie wait is between 5 and 15 minutes', () => {
    const wait = MeanSpawnSeconds(5 * 60 * 30, 15 * 60 * 30);
    expect(wait).to.be.above(300);
    expect(wait).to.be.below(900);
  });
  it('Halving min and max time (Lucky day) roughly halves the wait', () => {
    // Slightly over half: the per-frame spawn roll gets fewer tries in a shorter window
    const base = MeanSpawnSeconds(5 * 60 * 30, 15 * 60 * 30);
    const luckyDay = MeanSpawnSeconds(2.5 * 60 * 30, 7.5 * 60 * 30);
    expect(luckyDay / base).to.be.within(0.5, 0.55);
  });
  it('Equal min and max spawns right after min', () => {
    expect(MeanSpawnSeconds(30, 30)).to.be.closeTo(31 / 30, 1e-9);
  });
});

import { expect } from 'chai';
import { describe, it } from 'mocha';

import { AddClickSample, EffectiveClickRate, RateOf } from '../../src/Cache/CPS/ClickRates.js';

describe('AddClickSample', () => {
  it('Old data counts half after one half-life', () => {
    const stat = AddClickSample({ clicks: 100, secs: 100 }, 0, 10, 10);
    expect(stat.clicks).to.be.closeTo(50, 1e-9);
    expect(stat.secs).to.be.closeTo(60, 1e-9);
  });
});

describe('RateOf', () => {
  it('Is undefined with too little data', () => {
    expect(RateOf({ clicks: 10, secs: 2 }, 5)).to.equal(undefined);
  });
  it('Is clicks per second', () => {
    expect(RateOf({ clicks: 60, secs: 10 }, 5)).to.equal(6);
  });
});

describe('EffectiveClickRate', () => {
  it('Is 0 with nothing measured', () => {
    expect(EffectiveClickRate(0.1, { normal: undefined, buff: undefined })).to.equal(0);
  });
  it('Weights frenzy clicks by 777 and uptime', () => {
    // 1% uptime, 0.2/s normal, 10/s in frenzy
    const rate = EffectiveClickRate(0.01, { normal: 0.2, buff: 10 });
    expect(rate).to.be.closeTo(0.2 * 0.99 + 777 * 10 * 0.01, 1e-9);
  });
  it('An idle player who only clicks frenzies still gets value', () => {
    expect(EffectiveClickRate(0.01, { normal: 0, buff: 8 })).to.be.above(60);
  });
});

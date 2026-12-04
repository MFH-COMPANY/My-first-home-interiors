import { BadRequestException } from '@nestjs/common';
import { calculatePackage } from './quotation.service';

describe('quotation calculator', () => {
  it('uses integer cents and applies wastage, tax and margin deterministically', () => {
    expect(calculatePackage([{ quantity: 3, unitPriceCents: 100, wastageBps: 1000 }], { labourCents: 50, installationCents: 25, transportationCents: 25, taxBps: 1800, contingencyBps: 500, marginBps: 1000 })).toEqual({ subtotalCents: 400, labourCents: 50, installationCents: 25, transportationCents: 25, taxCents: 90, contingencyCents: 25, marginCents: 62, totalCents: 677 });
  });
  it('rejects unsafe or invalid authoritative inputs', () => {
    expect(() => calculatePackage([{ quantity: 0, unitPriceCents: 100, wastageBps: 0 }], {})).toThrow(BadRequestException);
    expect(() => calculatePackage([{ quantity: 1, unitPriceCents: 100, wastageBps: 0 }], { taxBps: 10001 })).toThrow(BadRequestException);
  });
  it('supports genuinely different package service charges', () => {
    const standard = calculatePackage([{ quantity: 1, unitPriceCents: 100, wastageBps: 0 }], { labourCents: 10 });
    const luxury = calculatePackage([{ quantity: 1, unitPriceCents: 250, wastageBps: 0 }], { labourCents: 40, installationCents: 20 });
    expect(luxury.totalCents).toBeGreaterThan(standard.totalCents);
  });
});

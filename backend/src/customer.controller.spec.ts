import { NotFoundException } from '@nestjs/common';
import { CustomerController } from './customer.controller';

describe('CustomerController ownership', () => {
  it('rejects saving another customer\'s design', async () => {
    const controller = new CustomerController({ generatedDesign: { findFirst: jest.fn().mockResolvedValue(null) } } as any);
    await expect(controller.save({ id: 'customer-1' }, 'design-owned-by-customer-2')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects modifying another customer\'s design before parsing or creating the modification', async () => {
    const create = jest.fn();
    const controller = new CustomerController({ generatedDesign: { findFirst: jest.fn().mockResolvedValue(null) }, designModification: { create } } as any);
    await expect(controller.modification({ id: 'customer-1' }, { designId: 'design-owned-by-customer-2', changes: '{}' })).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });
});

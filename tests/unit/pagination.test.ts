import { describe, it, expect } from 'vitest';
import { getPagination } from '../../src/infra/http/utils/pagination';

describe('getPagination', () => {
  it('applies defaults', () => {
    const qp = getPagination({});
    expect(qp.page).toBe(1);
    expect(qp.limit).toBe(20);
    expect(qp.start).toBe(0);
  });

  it('coerces strings and computes start', () => {
    const qp = getPagination({ page: '3', limit: '15' });
    expect(qp.page).toBe(3);
    expect(qp.limit).toBe(15);
    expect(qp.start).toBe(30);
  });

  it('bounds values', () => {
    // Invalid values should throw due to schema bounds
    expect(() => getPagination({ page: '-1', limit: '500' })).toThrow();
  });
});

import { describe, expect, it } from 'vitest';
import { BOOT_KEYS } from './bootKeys';
import { SAVE_KEY } from './save';

describe('the keys the Playgama start reads', () => {
  it('are the save', () => {
    expect([...BOOT_KEYS]).toEqual([SAVE_KEY]);
  });
});

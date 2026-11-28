
import { describe, it, expect, vi } from 'vitest';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('should return health status', () => {
    const appService = {
      getHealth: vi.fn().mockReturnValue({ status: 'ok' }),
    };

    const appController = new AppController(appService as any);

    expect(appController.getHealth()).toEqual({ status: 'ok' });
    expect(appService.getHealth).toHaveBeenCalled();
  });
});

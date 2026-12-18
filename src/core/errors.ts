export type DineSpotErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_EXISTS'
  | 'AUTH_REQUIRED'
  | 'ROLE_FORBIDDEN'
  | 'BR01_SLOT_INVALID'
  | 'BR02_DUPLICATE_RESERVATION'
  | 'BR03_NO_TABLE_AVAILABLE'
  | 'BR04_CONCURRENCY_CONFLICT'
  | 'BR05_RESERVATION_EXPIRED'
  | 'BR06_INVALID_CHECKIN';

export class DineSpotError extends Error {
  public readonly code: DineSpotErrorCode;

  constructor(code: DineSpotErrorCode, message: string) {
    super(message);
    this.name = 'DineSpotError';
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

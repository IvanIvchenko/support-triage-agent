export interface ErrorBody {
  status: number;
  code: string;
}

export class BusinessLogicError extends Error {
  public readonly status: number;
  public readonly code: string;

  public constructor(
    message: string,
    errorBody: ErrorBody,
    public readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'BusinessLogicError';
    this.status = errorBody.status;
    this.code = errorBody.code;
  }
}

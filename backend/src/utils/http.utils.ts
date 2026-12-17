import { Response } from 'express';

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export const respondToError = (res: Response, error: unknown): void => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message });
  } else {
    console.error(error);
    res.status(500).json({ message: 'An unexpected server error occurred' });
  }
};

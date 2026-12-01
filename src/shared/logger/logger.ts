import pino from 'pino';

import { requestContext } from './request-context.js';

const REDACT = {
  paths: ['customerEmail', 'email', 'subject', 'body', '*.customerEmail', '*.subject', '*.body'],
  censor: '[redacted]',
};

const createRoot = (level: string, destination: pino.DestinationStream = pino.destination(2)) =>
  pino({ level, redact: REDACT }, destination);

export class Logger {
  private static root = createRoot('info');

  public static configure(level: string, destination?: pino.DestinationStream): void {
    Logger.root = createRoot(level, destination);
  }

  public static get pino(): pino.Logger {
    return Logger.root;
  }

  public constructor(private readonly context: string) {}

  public debug(message: string, extra: object = {}): void {
    Logger.root.debug({ context: this.context, ...requestContext.getStore(), ...extra }, message);
  }

  public log(message: string, extra: object = {}): void {
    Logger.root.info({ context: this.context, ...requestContext.getStore(), ...extra }, message);
  }

  public warn(message: string, extra: object = {}): void {
    Logger.root.warn({ context: this.context, ...requestContext.getStore(), ...extra }, message);
  }

  public error(message: string, extra: object = {}): void {
    Logger.root.error({ context: this.context, ...requestContext.getStore(), ...extra }, message);
  }

  public fatal(message: string, extra: object = {}): void {
    Logger.root.fatal({ context: this.context, ...requestContext.getStore(), ...extra }, message);
  }
}

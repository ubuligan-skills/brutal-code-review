export const EXIT = Object.freeze({ OK: 0, INPUT: 1 });

export class CliError extends Error {
  constructor(message, exitCode = EXIT.INPUT) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
  }
}

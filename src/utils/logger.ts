// ============================================
// Logger Utility
// ============================================

import chalk from 'chalk';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

class Logger {
  private level: LogLevel = LogLevel.INFO;
  private logs: string[] = [];
  private isTerminalMode: boolean = false;

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  setTerminalMode(enabled: boolean): void {
    this.isTerminalMode = enabled;
  }

  debug(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.DEBUG) {
      const formatted = `[DEBUG] ${message}`;
      this.logs.push(formatted);
      if (!this.isTerminalMode) {
        console.log(chalk.gray(formatted), ...args);
      }
    }
  }

  info(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.INFO) {
      const formatted = `[INFO] ${message}`;
      this.logs.push(formatted);
      if (!this.isTerminalMode) {
        console.log(chalk.blue(formatted), ...args);
      }
    }
  }

  warn(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.WARN) {
      const formatted = `[WARN] ${message}`;
      this.logs.push(formatted);
      if (!this.isTerminalMode) {
        console.log(chalk.yellow(formatted), ...args);
      }
    }
  }

  error(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.ERROR) {
      const formatted = `[ERROR] ${message}`;
      this.logs.push(formatted);
      if (!this.isTerminalMode) {
        console.log(chalk.red(formatted), ...args);
      }
    }
  }

  success(message: string, ...args: unknown[]): void {
    const formatted = `[SUCCESS] ${message}`;
    this.logs.push(formatted);
    if (!this.isTerminalMode) {
      console.log(chalk.green(formatted), ...args);
    }
  }

  getLogs(): string[] {
    return [...this.logs];
  }

  clearLogs(): void {
    this.logs = [];
  }
}

export const logger = new Logger();

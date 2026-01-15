export declare enum LogLevel {
    DEBUG = 0,
    INFO = 1,
    WARN = 2,
    ERROR = 3
}
declare class Logger {
    private level;
    private logs;
    private isTerminalMode;
    setLevel(level: LogLevel): void;
    setTerminalMode(enabled: boolean): void;
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
    success(message: string, ...args: unknown[]): void;
    getLogs(): string[];
    clearLogs(): void;
}
export declare const logger: Logger;
export {};
//# sourceMappingURL=logger.d.ts.map
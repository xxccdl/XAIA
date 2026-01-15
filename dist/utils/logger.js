"use strict";
// ============================================
// Logger Utility
// ============================================
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = exports.LogLevel = void 0;
const chalk_1 = __importDefault(require("chalk"));
var LogLevel;
(function (LogLevel) {
    LogLevel[LogLevel["DEBUG"] = 0] = "DEBUG";
    LogLevel[LogLevel["INFO"] = 1] = "INFO";
    LogLevel[LogLevel["WARN"] = 2] = "WARN";
    LogLevel[LogLevel["ERROR"] = 3] = "ERROR";
})(LogLevel || (exports.LogLevel = LogLevel = {}));
class Logger {
    level = LogLevel.INFO;
    logs = [];
    isTerminalMode = false;
    setLevel(level) {
        this.level = level;
    }
    setTerminalMode(enabled) {
        this.isTerminalMode = enabled;
    }
    debug(message, ...args) {
        if (this.level <= LogLevel.DEBUG) {
            const formatted = `[DEBUG] ${message}`;
            this.logs.push(formatted);
            if (!this.isTerminalMode) {
                console.log(chalk_1.default.gray(formatted), ...args);
            }
        }
    }
    info(message, ...args) {
        if (this.level <= LogLevel.INFO) {
            const formatted = `[INFO] ${message}`;
            this.logs.push(formatted);
            if (!this.isTerminalMode) {
                console.log(chalk_1.default.blue(formatted), ...args);
            }
        }
    }
    warn(message, ...args) {
        if (this.level <= LogLevel.WARN) {
            const formatted = `[WARN] ${message}`;
            this.logs.push(formatted);
            if (!this.isTerminalMode) {
                console.log(chalk_1.default.yellow(formatted), ...args);
            }
        }
    }
    error(message, ...args) {
        if (this.level <= LogLevel.ERROR) {
            const formatted = `[ERROR] ${message}`;
            this.logs.push(formatted);
            if (!this.isTerminalMode) {
                console.log(chalk_1.default.red(formatted), ...args);
            }
        }
    }
    success(message, ...args) {
        const formatted = `[SUCCESS] ${message}`;
        this.logs.push(formatted);
        if (!this.isTerminalMode) {
            console.log(chalk_1.default.green(formatted), ...args);
        }
    }
    getLogs() {
        return [...this.logs];
    }
    clearLogs() {
        this.logs = [];
    }
}
exports.logger = new Logger();
//# sourceMappingURL=logger.js.map
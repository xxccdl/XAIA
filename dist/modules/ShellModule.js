"use strict";
// ============================================
// Shell Module - Execute shell commands
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.shellModule = exports.ShellModule = void 0;
const child_process_1 = require("child_process");
const util_1 = require("util");
const logger_1 = require("../utils/logger");
const WorkflowTracker_1 = require("../core/WorkflowTracker");
const helpers_1 = require("../utils/helpers");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
// Commands that typically start long-running servers
const SERVER_COMMANDS = [
    'npm start',
    'npm run dev',
    'npm run serve',
    'npm run watch',
    'yarn start',
    'yarn dev',
    'pnpm start',
    'pnpm dev',
    'node server',
    'node app',
    'node index',
    'nodemon',
    'ts-node',
    'python -m http.server',
    'python manage.py runserver',
    'flask run',
    'uvicorn',
    'gunicorn',
    'php -S',
    'ruby -run',
    'cargo run',
    'go run',
    'dotnet run',
    'docker-compose up',
    'docker run',
    'serve ',
    'live-server',
    'http-server',
    'vite',
    'next dev',
    'nuxt dev',
    'gatsby develop',
];
class ShellModule {
    shell;
    workingDir;
    runningProcesses = new Map();
    backgroundProcesses = new Map();
    constructor() {
        this.shell = this.getShellPath();
        this.workingDir = process.cwd();
    }
    getShellPath() {
        const osShell = (0, helpers_1.getOSShell)();
        switch (osShell) {
            case 'powershell':
                return 'powershell.exe';
            case 'cmd':
                return 'cmd.exe';
            default:
                return '/bin/bash';
        }
    }
    setWorkingDir(dir) {
        this.workingDir = dir;
    }
    getWorkingDir() {
        return this.workingDir;
    }
    // Check if command is likely to start a long-running server
    isServerCommand(command) {
        const lowerCommand = command.toLowerCase();
        return SERVER_COMMANDS.some(sc => lowerCommand.includes(sc.toLowerCase()));
    }
    async execute(commandConfig) {
        const { command, cwd, env, timeout = 30000 } = commandConfig;
        const workDir = cwd || this.workingDir;
        // Check if this is a server command - run in background mode
        if (this.isServerCommand(command)) {
            return this.executeBackground(commandConfig);
        }
        WorkflowTracker_1.workflowTracker.executingCommand(command);
        logger_1.logger.info(`Executing: ${command}`);
        try {
            const { stdout, stderr } = await execAsync(command, {
                cwd: workDir,
                env: { ...process.env, ...env },
                timeout,
                shell: this.shell,
                maxBuffer: 10 * 1024 * 1024, // 10MB
            });
            WorkflowTracker_1.workflowTracker.commandDone(true);
            return {
                stdout: stdout.trim(),
                stderr: stderr.trim(),
                exitCode: 0,
                success: true,
            };
        }
        catch (error) {
            WorkflowTracker_1.workflowTracker.commandDone(false);
            const execError = error;
            // Check if it was killed due to timeout
            if (execError.killed || (execError.message && execError.message.includes('TIMEOUT'))) {
                return {
                    stdout: execError.stdout || '',
                    stderr: `Command timed out after ${timeout}ms. Output so far:\n${execError.stderr || ''}`,
                    exitCode: 124, // Standard timeout exit code
                    success: false,
                };
            }
            return {
                stdout: execError.stdout || '',
                stderr: execError.stderr || execError.message || 'Command failed',
                exitCode: execError.code || 1,
                success: false,
            };
        }
    }
    // Execute command in background, return after collecting initial output
    async executeBackground(commandConfig, collectTime = 3000) {
        const { command, cwd, env } = commandConfig;
        const workDir = cwd || this.workingDir;
        WorkflowTracker_1.workflowTracker.executingCommand(`${command} (background)`);
        logger_1.logger.info(`Executing in background: ${command}`);
        return new Promise((resolve) => {
            const isWindows = process.platform === 'win32';
            const shellArgs = isWindows
                ? ['-Command', command]
                : ['-c', command];
            const child = (0, child_process_1.spawn)(this.shell, shellArgs, {
                cwd: workDir,
                env: { ...process.env, ...env },
                shell: false,
                detached: !isWindows, // Detach on Unix systems
            });
            const processId = `bg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const bgProcess = {
                id: processId,
                command,
                process: child,
                stdout: '',
                stderr: '',
                startTime: new Date(),
            };
            this.backgroundProcesses.set(processId, bgProcess);
            this.runningProcesses.set(processId, child);
            child.stdout?.on('data', (data) => {
                bgProcess.stdout += data.toString();
            });
            child.stderr?.on('data', (data) => {
                bgProcess.stderr += data.toString();
            });
            child.on('close', (code) => {
                this.runningProcesses.delete(processId);
                this.backgroundProcesses.delete(processId);
                logger_1.logger.info(`Background process ${processId} exited with code ${code}`);
            });
            child.on('error', (error) => {
                bgProcess.stderr += `\nProcess error: ${error.message}`;
                logger_1.logger.error(`Background process ${processId} error:`, error);
            });
            // Collect output for a few seconds then return
            setTimeout(() => {
                WorkflowTracker_1.workflowTracker.commandDone(true);
                const isRunning = !child.killed && child.exitCode === null;
                const statusMsg = isRunning
                    ? `[Server started in background - Process ID: ${processId}]`
                    : `[Process completed]`;
                resolve({
                    stdout: `${statusMsg}\n\nInitial output:\n${bgProcess.stdout || '(no output yet)'}`,
                    stderr: bgProcess.stderr,
                    exitCode: 0,
                    success: true,
                });
            }, collectTime);
        });
    }
    async executeStream(commandConfig, onStdout, onStderr) {
        const { command, cwd, env } = commandConfig;
        const workDir = cwd || this.workingDir;
        WorkflowTracker_1.workflowTracker.executingCommand(command);
        return new Promise((resolve) => {
            const isWindows = process.platform === 'win32';
            const shellArgs = isWindows
                ? ['-Command', command]
                : ['-c', command];
            const child = (0, child_process_1.spawn)(this.shell, shellArgs, {
                cwd: workDir,
                env: { ...process.env, ...env },
                shell: false,
            });
            const processId = `${Date.now()}-${Math.random()}`;
            this.runningProcesses.set(processId, child);
            let stdout = '';
            let stderr = '';
            child.stdout?.on('data', (data) => {
                const str = data.toString();
                stdout += str;
                onStdout(str);
            });
            child.stderr?.on('data', (data) => {
                const str = data.toString();
                stderr += str;
                onStderr(str);
            });
            child.on('close', (code) => {
                this.runningProcesses.delete(processId);
                const success = code === 0;
                WorkflowTracker_1.workflowTracker.commandDone(success);
                resolve({
                    stdout: stdout.trim(),
                    stderr: stderr.trim(),
                    exitCode: code || 0,
                    success,
                });
            });
            child.on('error', (error) => {
                this.runningProcesses.delete(processId);
                WorkflowTracker_1.workflowTracker.commandDone(false);
                resolve({
                    stdout: '',
                    stderr: error.message,
                    exitCode: 1,
                    success: false,
                });
            });
        });
    }
    async executeMultiple(commands) {
        const results = [];
        for (const command of commands) {
            const result = await this.execute({ command });
            results.push(result);
            if (!result.success) {
                // Stop on first failure
                break;
            }
        }
        return results;
    }
    // Get status of background processes
    getBackgroundProcesses() {
        return Array.from(this.backgroundProcesses.values());
    }
    // Kill a specific background process
    killProcess(processId) {
        const bgProcess = this.backgroundProcesses.get(processId);
        if (bgProcess) {
            try {
                bgProcess.process.kill();
                this.backgroundProcesses.delete(processId);
                this.runningProcesses.delete(processId);
                logger_1.logger.info(`Killed background process: ${processId}`);
                return true;
            }
            catch (error) {
                logger_1.logger.error(`Failed to kill process ${processId}:`, error);
                return false;
            }
        }
        return false;
    }
    killAll() {
        for (const [id, process] of this.runningProcesses) {
            try {
                process.kill();
                logger_1.logger.info(`Killed process: ${id}`);
            }
            catch (error) {
                logger_1.logger.error(`Failed to kill process ${id}:`, error);
            }
        }
        this.runningProcesses.clear();
        this.backgroundProcesses.clear();
    }
    // Safe command execution with user confirmation
    isDangerousCommand(command) {
        const dangerous = [
            'rm -rf',
            'rmdir /s',
            'del /f',
            'format',
            'mkfs',
            'dd if=',
            ':(){:|:&};:',
            'chmod -R 777',
            'sudo rm',
            '> /dev/sda',
        ];
        const lowerCommand = command.toLowerCase();
        return dangerous.some(d => lowerCommand.includes(d));
    }
}
exports.ShellModule = ShellModule;
exports.shellModule = new ShellModule();
//# sourceMappingURL=ShellModule.js.map
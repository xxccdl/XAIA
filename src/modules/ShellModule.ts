// ============================================
// Shell Module - Execute shell commands
// ============================================

import { exec, spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import { ShellCommand, ShellResult } from '../types';
import { logger } from '../utils/logger';
import { workflowTracker } from '../core/WorkflowTracker';
import { getOSShell } from '../utils/helpers';

const execAsync = promisify(exec);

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

export interface BackgroundProcess {
  id: string;
  command: string;
  process: ChildProcess;
  stdout: string;
  stderr: string;
  startTime: Date;
}

export class ShellModule {
  private shell: string;
  private workingDir: string;
  private runningProcesses: Map<string, ChildProcess> = new Map();
  private backgroundProcesses: Map<string, BackgroundProcess> = new Map();

  constructor() {
    this.shell = this.getShellPath();
    this.workingDir = process.cwd();
  }

  private getShellPath(): string {
    const osShell = getOSShell();
    switch (osShell) {
      case 'powershell':
        return 'powershell.exe';
      case 'cmd':
        return 'cmd.exe';
      default:
        return '/bin/bash';
    }
  }

  setWorkingDir(dir: string): void {
    this.workingDir = dir;
  }

  getWorkingDir(): string {
    return this.workingDir;
  }

  // Check if command is likely to start a long-running server
  isServerCommand(command: string): boolean {
    const lowerCommand = command.toLowerCase();
    return SERVER_COMMANDS.some(sc => lowerCommand.includes(sc.toLowerCase()));
  }

  async execute(commandConfig: ShellCommand): Promise<ShellResult> {
    const { command, cwd, env, timeout = 30000 } = commandConfig;
    const workDir = cwd || this.workingDir;

    // Check if this is a server command - run in background mode
    if (this.isServerCommand(command)) {
      return this.executeBackground(commandConfig);
    }

    workflowTracker.executingCommand(command);
    logger.info(`Executing: ${command}`);

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: workDir,
        env: { ...process.env, ...env },
        timeout,
        shell: this.shell,
        maxBuffer: 10 * 1024 * 1024, // 10MB
      });

      workflowTracker.commandDone(true);
      return {
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: 0,
        success: true,
      };
    } catch (error: unknown) {
      workflowTracker.commandDone(false);
      
      const execError = error as { stdout?: string; stderr?: string; code?: number; message?: string; killed?: boolean };
      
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
  async executeBackground(commandConfig: ShellCommand, collectTime = 3000): Promise<ShellResult> {
    const { command, cwd, env } = commandConfig;
    const workDir = cwd || this.workingDir;

    workflowTracker.executingCommand(`${command} (background)`);
    logger.info(`Executing in background: ${command}`);

    return new Promise((resolve) => {
      const isWindows = process.platform === 'win32';
      const shellArgs = isWindows 
        ? ['-Command', command]
        : ['-c', command];

      const child = spawn(this.shell, shellArgs, {
        cwd: workDir,
        env: { ...process.env, ...env },
        shell: false,
        detached: !isWindows, // Detach on Unix systems
      });

      const processId = `bg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      const bgProcess: BackgroundProcess = {
        id: processId,
        command,
        process: child,
        stdout: '',
        stderr: '',
        startTime: new Date(),
      };
      
      this.backgroundProcesses.set(processId, bgProcess);
      this.runningProcesses.set(processId, child);

      child.stdout?.on('data', (data: Buffer) => {
        bgProcess.stdout += data.toString();
      });

      child.stderr?.on('data', (data: Buffer) => {
        bgProcess.stderr += data.toString();
      });

      child.on('close', (code) => {
        this.runningProcesses.delete(processId);
        this.backgroundProcesses.delete(processId);
        logger.info(`Background process ${processId} exited with code ${code}`);
      });

      child.on('error', (error) => {
        bgProcess.stderr += `\nProcess error: ${error.message}`;
        logger.error(`Background process ${processId} error:`, error);
      });

      // Collect output for a few seconds then return
      setTimeout(() => {
        workflowTracker.commandDone(true);
        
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

  async executeStream(
    commandConfig: ShellCommand,
    onStdout: (data: string) => void,
    onStderr: (data: string) => void
  ): Promise<ShellResult> {
    const { command, cwd, env } = commandConfig;
    const workDir = cwd || this.workingDir;

    workflowTracker.executingCommand(command);

    return new Promise((resolve) => {
      const isWindows = process.platform === 'win32';
      const shellArgs = isWindows 
        ? ['-Command', command]
        : ['-c', command];

      const child = spawn(this.shell, shellArgs, {
        cwd: workDir,
        env: { ...process.env, ...env },
        shell: false,
      });

      const processId = `${Date.now()}-${Math.random()}`;
      this.runningProcesses.set(processId, child);

      let stdout = '';
      let stderr = '';

      child.stdout?.on('data', (data: Buffer) => {
        const str = data.toString();
        stdout += str;
        onStdout(str);
      });

      child.stderr?.on('data', (data: Buffer) => {
        const str = data.toString();
        stderr += str;
        onStderr(str);
      });

      child.on('close', (code) => {
        this.runningProcesses.delete(processId);
        const success = code === 0;
        workflowTracker.commandDone(success);

        resolve({
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code || 0,
          success,
        });
      });

      child.on('error', (error) => {
        this.runningProcesses.delete(processId);
        workflowTracker.commandDone(false);

        resolve({
          stdout: '',
          stderr: error.message,
          exitCode: 1,
          success: false,
        });
      });
    });
  }

  async executeMultiple(commands: string[]): Promise<ShellResult[]> {
    const results: ShellResult[] = [];
    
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
  getBackgroundProcesses(): BackgroundProcess[] {
    return Array.from(this.backgroundProcesses.values());
  }

  // Kill a specific background process
  killProcess(processId: string): boolean {
    const bgProcess = this.backgroundProcesses.get(processId);
    if (bgProcess) {
      try {
        bgProcess.process.kill();
        this.backgroundProcesses.delete(processId);
        this.runningProcesses.delete(processId);
        logger.info(`Killed background process: ${processId}`);
        return true;
      } catch (error) {
        logger.error(`Failed to kill process ${processId}:`, error);
        return false;
      }
    }
    return false;
  }

  killAll(): void {
    for (const [id, process] of this.runningProcesses) {
      try {
        process.kill();
        logger.info(`Killed process: ${id}`);
      } catch (error) {
        logger.error(`Failed to kill process ${id}:`, error);
      }
    }
    this.runningProcesses.clear();
    this.backgroundProcesses.clear();
  }

  // Safe command execution with user confirmation
  isDangerousCommand(command: string): boolean {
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

export const shellModule = new ShellModule();

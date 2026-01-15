import { ChildProcess } from 'child_process';
import { ShellCommand, ShellResult } from '../types';
export interface BackgroundProcess {
    id: string;
    command: string;
    process: ChildProcess;
    stdout: string;
    stderr: string;
    startTime: Date;
}
export declare class ShellModule {
    private shell;
    private workingDir;
    private runningProcesses;
    private backgroundProcesses;
    constructor();
    private getShellPath;
    setWorkingDir(dir: string): void;
    getWorkingDir(): string;
    isServerCommand(command: string): boolean;
    execute(commandConfig: ShellCommand): Promise<ShellResult>;
    executeBackground(commandConfig: ShellCommand, collectTime?: number): Promise<ShellResult>;
    executeStream(commandConfig: ShellCommand, onStdout: (data: string) => void, onStderr: (data: string) => void): Promise<ShellResult>;
    executeMultiple(commands: string[]): Promise<ShellResult[]>;
    getBackgroundProcesses(): BackgroundProcess[];
    killProcess(processId: string): boolean;
    killAll(): void;
    isDangerousCommand(command: string): boolean;
}
export declare const shellModule: ShellModule;
//# sourceMappingURL=ShellModule.d.ts.map
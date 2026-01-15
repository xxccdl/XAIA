import { EventEmitter } from 'events';
export declare class CoreEngine extends EventEmitter {
    private aiAgent;
    private isRunning;
    private currentWorkingDir;
    private maxIterations;
    private currentIterationDepth;
    private actionResults;
    private useParallelExecution;
    private trustMode;
    private retryAttempts;
    private retryDelay;
    constructor();
    initialize(): Promise<void>;
    private registerCommands;
    private setupWorkflowListeners;
    start(): Promise<void>;
    private handleInput;
    private processAIRequest;
    private isPartOfActionTag;
    private isActionTag;
    private getToolDisplayInfo;
    private processFeedback;
    private buildFeedbackMessage;
    private getActionKey;
    private executeWithRetry;
    private executeSingleAction;
    shutdown(): Promise<void>;
}
export declare const coreEngine: CoreEngine;
//# sourceMappingURL=CoreEngine.d.ts.map
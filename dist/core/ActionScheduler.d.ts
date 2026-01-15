import { ParsedAction } from '../ai/ActionParser';
interface DependencyNode {
    action: ParsedAction;
    index: number;
    dependencies: number[];
    dependents: number[];
    level: number;
}
interface ActionResult {
    action: string;
    success: boolean;
    output?: string;
    error?: string;
}
type ActionExecutor = (action: ParsedAction) => Promise<ActionResult>;
export declare class ActionScheduler {
    private maxConcurrent;
    constructor(maxConcurrent?: number);
    /**
     * Analyze dependencies between actions
     */
    analyzeDependencies(actions: ParsedAction[]): DependencyNode[];
    /**
     * Check if action2 depends on action1
     */
    private hasDependency;
    /**
     * Normalize path for comparison
     */
    private normalizePath;
    /**
     * Check if two paths are in the same directory
     */
    private isSameDirectory;
    /**
     * Calculate execution levels using topological sort
     */
    private calculateLevels;
    /**
     * Execute actions with parallel execution where possible
     */
    executeParallel(actions: ParsedAction[], executor: ActionExecutor, onProgress?: (completed: number, total: number, result: ActionResult) => void): Promise<ActionResult[]>;
    /**
     * Execute actions sequentially (fallback mode)
     */
    executeSequential(actions: ParsedAction[], executor: ActionExecutor, onProgress?: (completed: number, total: number, result: ActionResult) => void): Promise<ActionResult[]>;
    /**
     * Split array into chunks
     */
    private chunkArray;
    /**
     * Get execution plan for debugging/display
     */
    getExecutionPlan(actions: ParsedAction[]): string;
    /**
     * Get human-readable action description
     */
    private getActionDescription;
    /**
     * Set max concurrent executions
     */
    setMaxConcurrent(max: number): void;
}
export declare const actionScheduler: ActionScheduler;
export {};
//# sourceMappingURL=ActionScheduler.d.ts.map
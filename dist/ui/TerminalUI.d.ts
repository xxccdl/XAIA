import { EventEmitter } from 'events';
import { StatusUpdate, TodoItem } from '../types';
export declare class TerminalUI extends EventEmitter {
    private screen;
    private mainBox;
    private outputBox;
    private inputBox;
    private statusBox;
    private todoBox;
    private commandHistory;
    private historyIndex;
    private isInitialized;
    private outputLines;
    private renderBuffer;
    private renderTimer;
    private lastRenderTime;
    private pendingRender;
    private isPaused;
    private batchUpdateTimer;
    private pendingUpdates;
    private frameCount;
    private lastFrameTime;
    private currentLayout;
    private sidebarVisible;
    initialize(): Promise<void>;
    /**
     * Start batch update loop for optimized rendering
     */
    private startBatchUpdateLoop;
    /**
     * Queue an update for batch processing
     */
    private queueUpdate;
    /**
     * Immediate render without throttling
     */
    private immediateRender;
    /**
     * Handle terminal resize with responsive layout
     */
    private handleResize;
    /**
     * Apply layout based on current breakpoint - Optimized
     */
    private applyLayout;
    private createLayout;
    private setupKeyBindings;
    /**
     * Toggle sidebar visibility
     */
    private toggleSidebar;
    private showWelcome;
    /**
     * Throttled render to prevent excessive updates
     */
    private throttledRender;
    /**
     * Actual render operation
     */
    private doRender;
    /**
     * Queue chunk for rendering (used in streaming)
     */
    private queueChunk;
    /**
     * Flush render queue
     */
    private flushRenderQueue;
    /**
     * Update output box display
     */
    private updateOutputDisplay;
    appendOutput(text: string): void;
    clearOutput(): void;
    clearResiduals(): void;
    updateStatus(update: StatusUpdate): void;
    updateTodos(todos: TodoItem[]): void;
    private spinnerIndex;
    private spinnerFrames;
    private getSpinner;
    private getProgressBar;
    render(): void;
    safeAppendOutput(text: string): void;
    private ensureProperTags;
    private isValidBlessedTag;
    destroy(): void;
    showError(message: string): void;
    /**
     * Show boxed error with suggestions
     */
    showBoxedError(title: string, message: string, suggestions?: string[]): void;
    showSuccess(message: string): void;
    showInfo(message: string): void;
    showWarning(message: string): void;
    /**
     * Show tool execution card
     */
    showToolCard(toolName: string, target: string, status: 'running' | 'success' | 'error'): void;
    /**
     * Get file icon based on extension
     */
    getFileIcon(filePath: string): string;
    /**
     * Show file operation with icon
     */
    showFileOperation(operation: 'read' | 'write' | 'edit' | 'delete', filePath: string): void;
    streamOutput(chunk: string): void;
    finishStream(): void;
    /**
     * Get current layout mode
     */
    getLayoutMode(): string;
    /**
     * Check if sidebar is visible
     */
    isSidebarVisible(): boolean;
}
export declare const terminalUI: TerminalUI;
//# sourceMappingURL=TerminalUI.d.ts.map
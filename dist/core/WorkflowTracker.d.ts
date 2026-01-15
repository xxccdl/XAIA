import { TodoItem, WorkflowState, HistoryEntry, StatusUpdate } from '../types';
import { EventEmitter } from 'events';
export declare class WorkflowTracker extends EventEmitter {
    private state;
    constructor();
    createTodo(content: string): TodoItem;
    updateTodoStatus(id: string, status: TodoItem['status']): void;
    getTodo(id: string): TodoItem | undefined;
    getTodos(): TodoItem[];
    clearTodos(): void;
    getNextPendingTodo(): TodoItem | undefined;
    deleteTodo(id: string): void;
    setStatus(status: WorkflowState['status'], task?: string): void;
    getStatus(): {
        status: WorkflowState['status'];
        task: string;
    };
    addHistoryEntry(type: HistoryEntry['type'], content: string): void;
    getHistory(limit?: number): HistoryEntry[];
    clearHistory(): void;
    getState(): WorkflowState;
    emitStatusUpdate(update: StatusUpdate): void;
    startThinking(): void;
    startCreatingTodos(): void;
    creatingFolder(path: string): void;
    folderCreated(path: string, success: boolean): void;
    creatingFile(filename: string): void;
    fileCreated(filename: string, success: boolean): void;
    searchingWeb(query: string): void;
    readingWeb(url: string, progress?: number): void;
    executingCommand(command: string): void;
    commandDone(success: boolean): void;
}
export declare const workflowTracker: WorkflowTracker;
//# sourceMappingURL=WorkflowTracker.d.ts.map
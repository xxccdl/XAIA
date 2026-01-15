// ============================================
// Workflow Tracker - Todo List and Status Management
// ============================================

import { TodoItem, WorkflowState, HistoryEntry, StatusUpdate, StatusDisplayType } from '../types';
import { generateId } from '../utils/helpers';
import { EventEmitter } from 'events';

export class WorkflowTracker extends EventEmitter {
  private state: WorkflowState;

  constructor() {
    super();
    this.state = {
      currentTask: '',
      status: 'idle',
      todos: [],
      history: [],
    };
  }

  // Todo Management
  createTodo(content: string): TodoItem {
    const todo: TodoItem = {
      id: generateId(),
      content,
      status: 'waiting',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.state.todos.push(todo);
    this.emit('todo:created', todo);
    this.emit('state:changed', this.state);
    return todo;
  }

  updateTodoStatus(id: string, status: TodoItem['status']): void {
    const todo = this.state.todos.find(t => t.id === id);
    if (todo) {
      todo.status = status;
      todo.updatedAt = new Date();
      this.emit('todo:updated', todo);
      this.emit('state:changed', this.state);
    }
  }

  getTodo(id: string): TodoItem | undefined {
    return this.state.todos.find(t => t.id === id);
  }

  getTodos(): TodoItem[] {
    return [...this.state.todos];
  }

  clearTodos(): void {
    this.state.todos = [];
    this.emit('todos:cleared');
    this.emit('state:changed', this.state);
  }

  getNextPendingTodo(): TodoItem | undefined {
    return this.state.todos.find(t => t.status === 'waiting');
  }

  deleteTodo(id: string): void {
    const index = this.state.todos.findIndex(t => t.id === id);
    if (index !== -1) {
      this.state.todos.splice(index, 1);
      this.emit('todo:deleted', id);
      this.emit('state:changed', this.state);
    }
  }

  // Status Management
  setStatus(status: WorkflowState['status'], task = ''): void {
    this.state.status = status;
    this.state.currentTask = task;
    this.emit('status:changed', { status, task });
    this.emit('state:changed', this.state);
  }

  getStatus(): { status: WorkflowState['status']; task: string } {
    return {
      status: this.state.status,
      task: this.state.currentTask,
    };
  }

  // History Management
  addHistoryEntry(type: HistoryEntry['type'], content: string): void {
    const entry: HistoryEntry = {
      timestamp: new Date(),
      type,
      content,
    };
    this.state.history.push(entry);
    
    // Keep only last 100 entries
    if (this.state.history.length > 100) {
      this.state.history = this.state.history.slice(-100);
    }
    
    this.emit('history:added', entry);
  }

  getHistory(limit = 50): HistoryEntry[] {
    return this.state.history.slice(-limit);
  }

  clearHistory(): void {
    this.state.history = [];
    this.emit('history:cleared');
  }

  // State Access
  getState(): WorkflowState {
    return { ...this.state };
  }

  // Status display helpers
  emitStatusUpdate(update: StatusUpdate): void {
    this.emit('status:update', update);
  }

  startThinking(): void {
    this.emitStatusUpdate({ type: 'thinking', message: 'xaia: thinking...' });
  }

  startCreatingTodos(): void {
    this.emitStatusUpdate({ type: 'creating_todos', message: 'xaia: creating todos...' });
  }

  creatingFolder(path: string): void {
    this.emitStatusUpdate({ type: 'creating_folder', message: `xaia: create folder:${path}` });
  }

  folderCreated(path: string, success: boolean): void {
    this.emitStatusUpdate({ 
      type: success ? 'done' : 'error', 
      message: `xaia: create folder:${path} --${success ? 'done' : 'failed'}`,
      success 
    });
  }

  creatingFile(filename: string): void {
    this.emitStatusUpdate({ type: 'creating_file', message: `xaia: creating file—"${filename}"` });
  }

  fileCreated(filename: string, success: boolean): void {
    this.emitStatusUpdate({ 
      type: success ? 'done' : 'error', 
      message: `xaia: creating file—"${filename}" --${success ? 'done' : 'false'}`,
      success 
    });
  }

  searchingWeb(query: string): void {
    this.emitStatusUpdate({ type: 'searching_web', message: `xaia: searching web for "${query}"...` });
  }

  readingWeb(url: string, progress?: number): void {
    this.emitStatusUpdate({ 
      type: 'reading_web', 
      message: `xaia: reading web content...`,
      progress 
    });
  }

  executingCommand(command: string): void {
    this.emitStatusUpdate({ type: 'executing_command', message: `xaia: executing: ${command}` });
  }

  commandDone(success: boolean): void {
    this.emitStatusUpdate({ 
      type: success ? 'done' : 'error', 
      message: `xaia: command ${success ? 'completed' : 'failed'}`,
      success 
    });
  }
}

export const workflowTracker = new WorkflowTracker();

"use strict";
// ============================================
// Workflow Tracker - Todo List and Status Management
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.workflowTracker = exports.WorkflowTracker = void 0;
const helpers_1 = require("../utils/helpers");
const events_1 = require("events");
class WorkflowTracker extends events_1.EventEmitter {
    state;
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
    createTodo(content) {
        const todo = {
            id: (0, helpers_1.generateId)(),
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
    updateTodoStatus(id, status) {
        const todo = this.state.todos.find(t => t.id === id);
        if (todo) {
            todo.status = status;
            todo.updatedAt = new Date();
            this.emit('todo:updated', todo);
            this.emit('state:changed', this.state);
        }
    }
    getTodo(id) {
        return this.state.todos.find(t => t.id === id);
    }
    getTodos() {
        return [...this.state.todos];
    }
    clearTodos() {
        this.state.todos = [];
        this.emit('todos:cleared');
        this.emit('state:changed', this.state);
    }
    getNextPendingTodo() {
        return this.state.todos.find(t => t.status === 'waiting');
    }
    deleteTodo(id) {
        const index = this.state.todos.findIndex(t => t.id === id);
        if (index !== -1) {
            this.state.todos.splice(index, 1);
            this.emit('todo:deleted', id);
            this.emit('state:changed', this.state);
        }
    }
    // Status Management
    setStatus(status, task = '') {
        this.state.status = status;
        this.state.currentTask = task;
        this.emit('status:changed', { status, task });
        this.emit('state:changed', this.state);
    }
    getStatus() {
        return {
            status: this.state.status,
            task: this.state.currentTask,
        };
    }
    // History Management
    addHistoryEntry(type, content) {
        const entry = {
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
    getHistory(limit = 50) {
        return this.state.history.slice(-limit);
    }
    clearHistory() {
        this.state.history = [];
        this.emit('history:cleared');
    }
    // State Access
    getState() {
        return { ...this.state };
    }
    // Status display helpers
    emitStatusUpdate(update) {
        this.emit('status:update', update);
    }
    startThinking() {
        this.emitStatusUpdate({ type: 'thinking', message: 'xaia: thinking...' });
    }
    startCreatingTodos() {
        this.emitStatusUpdate({ type: 'creating_todos', message: 'xaia: creating todos...' });
    }
    creatingFolder(path) {
        this.emitStatusUpdate({ type: 'creating_folder', message: `xaia: create folder:${path}` });
    }
    folderCreated(path, success) {
        this.emitStatusUpdate({
            type: success ? 'done' : 'error',
            message: `xaia: create folder:${path} --${success ? 'done' : 'failed'}`,
            success
        });
    }
    creatingFile(filename) {
        this.emitStatusUpdate({ type: 'creating_file', message: `xaia: creating file—"${filename}"` });
    }
    fileCreated(filename, success) {
        this.emitStatusUpdate({
            type: success ? 'done' : 'error',
            message: `xaia: creating file—"${filename}" --${success ? 'done' : 'false'}`,
            success
        });
    }
    searchingWeb(query) {
        this.emitStatusUpdate({ type: 'searching_web', message: `xaia: searching web for "${query}"...` });
    }
    readingWeb(url, progress) {
        this.emitStatusUpdate({
            type: 'reading_web',
            message: `xaia: reading web content...`,
            progress
        });
    }
    executingCommand(command) {
        this.emitStatusUpdate({ type: 'executing_command', message: `xaia: executing: ${command}` });
    }
    commandDone(success) {
        this.emitStatusUpdate({
            type: success ? 'done' : 'error',
            message: `xaia: command ${success ? 'completed' : 'failed'}`,
            success
        });
    }
}
exports.WorkflowTracker = WorkflowTracker;
exports.workflowTracker = new WorkflowTracker();
//# sourceMappingURL=WorkflowTracker.js.map
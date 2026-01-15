"use strict";
// ============================================
// Action Scheduler - Concurrent execution engine
// ============================================
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.actionScheduler = exports.ActionScheduler = void 0;
const path = __importStar(require("path"));
class ActionScheduler {
    maxConcurrent;
    constructor(maxConcurrent = 5) {
        this.maxConcurrent = maxConcurrent;
    }
    /**
     * Analyze dependencies between actions
     */
    analyzeDependencies(actions) {
        const nodes = actions.map((action, index) => ({
            action,
            index,
            dependencies: [],
            dependents: [],
            level: 0,
        }));
        // Build dependency graph
        for (let i = 0; i < actions.length; i++) {
            for (let j = 0; j < i; j++) {
                if (this.hasDependency(actions[j], actions[i])) {
                    nodes[i].dependencies.push(j);
                    nodes[j].dependents.push(i);
                }
            }
        }
        // Calculate levels using topological sort
        this.calculateLevels(nodes);
        return nodes;
    }
    /**
     * Check if action2 depends on action1
     */
    hasDependency(action1, action2) {
        // Same file operations must be sequential
        if (action1.path && action2.path) {
            const path1 = this.normalizePath(action1.path);
            const path2 = this.normalizePath(action2.path);
            // Edit depends on create for same file
            if (action2.type === 'edit_file' && action1.type === 'create_file') {
                if (path1 === path2)
                    return true;
            }
            // File operations in same directory should be conservative
            if (this.isSameDirectory(path1, path2)) {
                // mkdir must come before file operations in that directory
                if (action1.type === 'create_folder') {
                    if (path2.startsWith(path1 + '/') || path2.startsWith(path1 + '\\')) {
                        return true;
                    }
                }
            }
        }
        // Command dependencies
        if (action1.type === 'run_command' && action2.type === 'run_command') {
            const cmd1 = action1.command?.toLowerCase() || '';
            const cmd2 = action2.command?.toLowerCase() || '';
            // npm install must come before npm start/run
            if (cmd1.includes('npm install') || cmd1.includes('npm i ')) {
                if (cmd2.includes('npm start') || cmd2.includes('npm run') ||
                    cmd2.includes('npm test') || cmd2.includes('node ')) {
                    return true;
                }
            }
            // cd commands affect subsequent commands
            if (cmd1.startsWith('cd ')) {
                return true;
            }
            // mkdir must come before operations in that directory
            if (cmd1.includes('mkdir')) {
                const dirMatch = cmd1.match(/mkdir\s+(?:-p\s+)?["']?([^\s"']+)/);
                if (dirMatch && cmd2.includes(dirMatch[1])) {
                    return true;
                }
            }
        }
        // File creation before command that uses it
        if (action1.type === 'create_file' && action2.type === 'run_command') {
            const filePath = action1.path || '';
            const cmd = action2.command || '';
            const fileName = path.basename(filePath);
            if (cmd.includes(fileName) || cmd.includes(filePath)) {
                return true;
            }
        }
        // Web search before fetch (if they're related)
        if (action1.type === 'search_web' && action2.type === 'read_web') {
            return true; // Conservative: assume search results inform fetch
        }
        return false;
    }
    /**
     * Normalize path for comparison
     */
    normalizePath(p) {
        return p.replace(/\\/g, '/').replace(/\/+/g, '/').toLowerCase();
    }
    /**
     * Check if two paths are in the same directory
     */
    isSameDirectory(path1, path2) {
        const dir1 = path.dirname(path1);
        const dir2 = path.dirname(path2);
        return dir1 === dir2;
    }
    /**
     * Calculate execution levels using topological sort
     */
    calculateLevels(nodes) {
        const visited = new Set();
        const levels = new Map();
        const calculateLevel = (index) => {
            if (levels.has(index)) {
                return levels.get(index);
            }
            const node = nodes[index];
            let maxDepLevel = -1;
            for (const depIndex of node.dependencies) {
                maxDepLevel = Math.max(maxDepLevel, calculateLevel(depIndex));
            }
            const level = maxDepLevel + 1;
            levels.set(index, level);
            node.level = level;
            return level;
        };
        for (let i = 0; i < nodes.length; i++) {
            calculateLevel(i);
        }
    }
    /**
     * Execute actions with parallel execution where possible
     */
    async executeParallel(actions, executor, onProgress) {
        if (actions.length === 0) {
            return [];
        }
        const nodes = this.analyzeDependencies(actions);
        const results = new Array(actions.length);
        const completed = new Set();
        const failed = new Set();
        let completedCount = 0;
        // Group actions by level
        const levels = new Map();
        for (const node of nodes) {
            if (!levels.has(node.level)) {
                levels.set(node.level, []);
            }
            levels.get(node.level).push(node.index);
        }
        // Execute level by level
        const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);
        for (const level of sortedLevels) {
            const levelActions = levels.get(level);
            // Check if any dependencies failed
            const canExecute = levelActions.filter(index => {
                const node = nodes[index];
                return !node.dependencies.some(dep => failed.has(dep));
            });
            // Mark actions with failed dependencies as failed
            for (const index of levelActions) {
                if (!canExecute.includes(index)) {
                    failed.add(index);
                    results[index] = {
                        action: actions[index].type,
                        success: false,
                        error: 'Skipped due to failed dependency'
                    };
                    completedCount++;
                    if (onProgress) {
                        onProgress(completedCount, actions.length, results[index]);
                    }
                }
            }
            // Execute remaining actions in parallel (with concurrency limit)
            const chunks = this.chunkArray(canExecute, this.maxConcurrent);
            for (const chunk of chunks) {
                const promises = chunk.map(async (index) => {
                    try {
                        const result = await executor(actions[index]);
                        results[index] = result;
                        if (result.success) {
                            completed.add(index);
                        }
                        else {
                            failed.add(index);
                        }
                        completedCount++;
                        if (onProgress) {
                            onProgress(completedCount, actions.length, result);
                        }
                    }
                    catch (error) {
                        const errorResult = {
                            action: actions[index].type,
                            success: false,
                            error: error instanceof Error ? error.message : 'Unknown error'
                        };
                        results[index] = errorResult;
                        failed.add(index);
                        completedCount++;
                        if (onProgress) {
                            onProgress(completedCount, actions.length, errorResult);
                        }
                    }
                });
                await Promise.all(promises);
            }
        }
        return results;
    }
    /**
     * Execute actions sequentially (fallback mode)
     */
    async executeSequential(actions, executor, onProgress) {
        const results = [];
        for (let i = 0; i < actions.length; i++) {
            try {
                const result = await executor(actions[i]);
                results.push(result);
                if (onProgress) {
                    onProgress(i + 1, actions.length, result);
                }
            }
            catch (error) {
                const errorResult = {
                    action: actions[i].type,
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error'
                };
                results.push(errorResult);
                if (onProgress) {
                    onProgress(i + 1, actions.length, errorResult);
                }
            }
        }
        return results;
    }
    /**
     * Split array into chunks
     */
    chunkArray(array, chunkSize) {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    }
    /**
     * Get execution plan for debugging/display
     */
    getExecutionPlan(actions) {
        const nodes = this.analyzeDependencies(actions);
        const levels = new Map();
        for (const node of nodes) {
            if (!levels.has(node.level)) {
                levels.set(node.level, []);
            }
            levels.get(node.level).push(node);
        }
        const lines = ['Execution Plan:'];
        const sortedLevels = Array.from(levels.keys()).sort((a, b) => a - b);
        for (const level of sortedLevels) {
            const levelNodes = levels.get(level);
            const canParallel = levelNodes.length > 1;
            lines.push(`\nLevel ${level}${canParallel ? ' (parallel)' : ''}:`);
            for (const node of levelNodes) {
                const actionDesc = this.getActionDescription(node.action);
                const deps = node.dependencies.length > 0
                    ? ` [depends on: ${node.dependencies.join(', ')}]`
                    : '';
                lines.push(`  ${node.index}. ${actionDesc}${deps}`);
            }
        }
        return lines.join('\n');
    }
    /**
     * Get human-readable action description
     */
    getActionDescription(action) {
        switch (action.type) {
            case 'create_folder':
                return `mkdir ${action.path}`;
            case 'create_file':
                return `write ${action.path}`;
            case 'edit_file':
                return `edit ${action.path}`;
            case 'run_command':
                return `exec: ${(action.command || '').substring(0, 40)}${(action.command || '').length > 40 ? '...' : ''}`;
            case 'search_web':
                return `search: ${action.query}`;
            case 'read_web':
                return `fetch: ${action.url}`;
            case 'todo_create':
                return `todo: ${action.content}`;
            case 'todo_update':
                return `todo update: ${action.id}`;
            default:
                return action.type;
        }
    }
    /**
     * Set max concurrent executions
     */
    setMaxConcurrent(max) {
        this.maxConcurrent = Math.max(1, max);
    }
}
exports.ActionScheduler = ActionScheduler;
exports.actionScheduler = new ActionScheduler();
//# sourceMappingURL=ActionScheduler.js.map
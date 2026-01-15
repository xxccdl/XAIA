"use strict";
// ============================================
// Tool Module - Advanced AI Tools
// ============================================
// Provides file reading, searching, git operations,
// and system information tools for the AI agent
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.toolModule = exports.ToolModule = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const fast_glob_1 = __importDefault(require("fast-glob"));
const simple_git_1 = __importDefault(require("simple-git"));
// ============================================
// Tool Module Class
// ============================================
class ToolModule {
    workingDir;
    git;
    constructor() {
        this.workingDir = process.cwd();
        this.git = (0, simple_git_1.default)(this.workingDir);
    }
    setWorkingDir(dir) {
        this.workingDir = dir;
        this.git = (0, simple_git_1.default)(dir);
    }
    // ============================================
    // File Reading Tools
    // ============================================
    /**
     * Read file content with optional line range
     */
    async readFile(filePath, options) {
        try {
            const fullPath = this.resolvePath(filePath);
            if (!fs.existsSync(fullPath)) {
                return { success: false, error: `File not found: ${filePath}` };
            }
            const stats = fs.statSync(fullPath);
            if (stats.isDirectory()) {
                return { success: false, error: `Path is a directory: ${filePath}` };
            }
            // Check file size (limit to 1MB for safety)
            if (stats.size > 1024 * 1024) {
                // For large files, read only specified range or first 1000 lines
                return this.readLargeFile(fullPath, options);
            }
            const content = fs.readFileSync(fullPath, options?.encoding || 'utf-8');
            if (options?.startLine !== undefined || options?.endLine !== undefined) {
                const lines = content.split('\n');
                const start = (options.startLine || 1) - 1;
                const end = options.endLine || lines.length;
                const selectedLines = lines.slice(start, end);
                return {
                    success: true,
                    output: selectedLines.map((line, i) => `${start + i + 1}: ${line}`).join('\n'),
                    data: {
                        totalLines: lines.length,
                        displayedRange: `${start + 1}-${end}`,
                    }
                };
            }
            return {
                success: true,
                output: content,
                data: {
                    size: stats.size,
                    modified: stats.mtime,
                }
            };
        }
        catch (error) {
            return { success: false, error: `Failed to read file: ${error}` };
        }
    }
    async readLargeFile(filePath, options) {
        return new Promise((resolve) => {
            const lines = [];
            const startLine = (options?.startLine || 1) - 1;
            const endLine = options?.endLine || startLine + 1000;
            let currentLine = 0;
            const stream = fs.createReadStream(filePath, { encoding: options?.encoding || 'utf-8' });
            let buffer = '';
            stream.on('data', (chunk) => {
                buffer += chunk.toString();
                const parts = buffer.split('\n');
                buffer = parts.pop() || '';
                for (const line of parts) {
                    if (currentLine >= startLine && currentLine < endLine) {
                        lines.push(`${currentLine + 1}: ${line}`);
                    }
                    currentLine++;
                    if (currentLine >= endLine) {
                        stream.destroy();
                        break;
                    }
                }
            });
            stream.on('close', () => {
                resolve({
                    success: true,
                    output: lines.join('\n'),
                    data: {
                        displayedRange: `${startLine + 1}-${Math.min(currentLine, endLine)}`,
                        note: 'Large file - showing partial content'
                    }
                });
            });
            stream.on('error', (error) => {
                resolve({ success: false, error: `Failed to read large file: ${error}` });
            });
        });
    }
    // ============================================
    // File Search Tools
    // ============================================
    /**
     * Search for files using glob patterns
     */
    async searchFiles(pattern, options) {
        try {
            const defaultIgnore = [
                '**/node_modules/**',
                '**/.git/**',
                '**/dist/**',
                '**/build/**',
                '**/.next/**',
                '**/coverage/**',
            ];
            const files = await (0, fast_glob_1.default)(pattern, {
                cwd: this.workingDir,
                ignore: [...defaultIgnore, ...(options?.ignore || [])],
                dot: true,
                onlyFiles: false,
                stats: true,
                absolute: false,
            });
            const results = files
                .slice(0, options?.maxResults || 50)
                .map(file => ({
                path: typeof file === 'string' ? file : file.path,
                name: path.basename(typeof file === 'string' ? file : file.path),
                size: typeof file === 'string' ? 0 : file.stats?.size || 0,
                modified: typeof file === 'string' ? new Date() : file.stats?.mtime || new Date(),
                isDirectory: typeof file === 'string' ? false : file.stats?.isDirectory() || false,
            }));
            return {
                success: true,
                output: results.map(r => {
                    const icon = r.isDirectory ? '[DIR]' : '[FILE]';
                    const size = r.isDirectory ? '' : ` (${this.formatSize(r.size)})`;
                    return `${icon} ${r.path}${size}`;
                }).join('\n'),
                data: { count: results.length, results }
            };
        }
        catch (error) {
            return { success: false, error: `File search failed: ${error}` };
        }
    }
    /**
     * Search for content within files (grep-like)
     */
    async grepFiles(searchPattern, filePattern, options) {
        try {
            const files = await (0, fast_glob_1.default)(filePattern || '**/*', {
                cwd: this.workingDir,
                ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
                onlyFiles: true,
                absolute: true,
            });
            const results = [];
            const maxResults = options?.maxResults || 100;
            const flags = options?.caseSensitive ? 'g' : 'gi';
            const regex = new RegExp(searchPattern, flags);
            for (const filePath of files) {
                if (results.length >= maxResults)
                    break;
                try {
                    // Skip binary files
                    const buffer = Buffer.alloc(512);
                    const fd = fs.openSync(filePath, 'r');
                    fs.readSync(fd, buffer, 0, 512, 0);
                    fs.closeSync(fd);
                    if (buffer.includes(0))
                        continue;
                    const content = fs.readFileSync(filePath, 'utf-8');
                    const lines = content.split('\n');
                    for (let i = 0; i < lines.length && results.length < maxResults; i++) {
                        const match = regex.exec(lines[i]);
                        if (match) {
                            results.push({
                                file: path.relative(this.workingDir, filePath),
                                line: i + 1,
                                content: lines[i].trim().substring(0, 200),
                                matchStart: match.index,
                                matchEnd: match.index + match[0].length,
                            });
                        }
                        regex.lastIndex = 0; // Reset regex state
                    }
                }
                catch {
                    // Skip unreadable files
                }
            }
            return {
                success: true,
                output: results.map(r => `${r.file}:${r.line}: ${r.content}`).join('\n'),
                data: { count: results.length, results }
            };
        }
        catch (error) {
            return { success: false, error: `Grep failed: ${error}` };
        }
    }
    /**
     * Get file/directory tree structure
     */
    async getTree(dirPath, options) {
        try {
            const targetDir = this.resolvePath(dirPath || '.');
            const maxDepth = options?.maxDepth || 3;
            const maxFiles = options?.maxFiles || 100;
            let fileCount = 0;
            const buildTree = (dir, depth, prefix) => {
                if (depth > maxDepth || fileCount >= maxFiles)
                    return [];
                const lines = [];
                let entries;
                try {
                    entries = fs.readdirSync(dir, { withFileTypes: true });
                }
                catch {
                    return [`${prefix}[access denied]`];
                }
                // Sort: directories first, then files
                entries.sort((a, b) => {
                    if (a.isDirectory() !== b.isDirectory()) {
                        return a.isDirectory() ? -1 : 1;
                    }
                    return a.name.localeCompare(b.name);
                });
                // Filter common ignore patterns
                entries = entries.filter(e => !['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(e.name));
                entries.forEach((entry, index) => {
                    if (fileCount >= maxFiles)
                        return;
                    const isLast = index === entries.length - 1;
                    const connector = isLast ? '└── ' : '├── ';
                    const icon = entry.isDirectory() ? '📁' : '📄';
                    lines.push(`${prefix}${connector}${icon} ${entry.name}`);
                    fileCount++;
                    if (entry.isDirectory()) {
                        const newPrefix = prefix + (isLast ? '    ' : '│   ');
                        const subLines = buildTree(path.join(dir, entry.name), depth + 1, newPrefix);
                        lines.push(...subLines);
                    }
                });
                return lines;
            };
            const treeLines = buildTree(targetDir, 0, '');
            const rootName = path.basename(targetDir);
            return {
                success: true,
                output: `📁 ${rootName}/\n${treeLines.join('\n')}`,
                data: { fileCount }
            };
        }
        catch (error) {
            return { success: false, error: `Failed to build tree: ${error}` };
        }
    }
    // ============================================
    // Git Tools
    // ============================================
    /**
     * Get git repository status
     */
    async gitStatus() {
        try {
            const isRepo = await this.git.checkIsRepo();
            if (!isRepo) {
                return { success: false, error: 'Not a git repository' };
            }
            const status = await this.git.status();
            const gitStatus = {
                branch: status.current || 'unknown',
                ahead: status.ahead,
                behind: status.behind,
                staged: status.staged,
                modified: status.modified,
                deleted: status.deleted,
                untracked: status.not_added,
                conflicted: status.conflicted,
            };
            let output = `Branch: ${gitStatus.branch}`;
            if (gitStatus.ahead > 0)
                output += ` (ahead by ${gitStatus.ahead})`;
            if (gitStatus.behind > 0)
                output += ` (behind by ${gitStatus.behind})`;
            output += '\n';
            if (gitStatus.staged.length > 0) {
                output += `\nStaged (${gitStatus.staged.length}):\n`;
                output += gitStatus.staged.map(f => `  + ${f}`).join('\n');
            }
            if (gitStatus.modified.length > 0) {
                output += `\nModified (${gitStatus.modified.length}):\n`;
                output += gitStatus.modified.map(f => `  ~ ${f}`).join('\n');
            }
            if (gitStatus.deleted.length > 0) {
                output += `\nDeleted (${gitStatus.deleted.length}):\n`;
                output += gitStatus.deleted.map(f => `  - ${f}`).join('\n');
            }
            if (gitStatus.untracked.length > 0) {
                output += `\nUntracked (${gitStatus.untracked.length}):\n`;
                output += gitStatus.untracked.map(f => `  ? ${f}`).join('\n');
            }
            if (gitStatus.conflicted.length > 0) {
                output += `\nConflicted (${gitStatus.conflicted.length}):\n`;
                output += gitStatus.conflicted.map(f => `  ! ${f}`).join('\n');
            }
            return { success: true, output, data: gitStatus };
        }
        catch (error) {
            return { success: false, error: `Git status failed: ${error}` };
        }
    }
    /**
     * Get git log
     */
    async gitLog(options) {
        try {
            const isRepo = await this.git.checkIsRepo();
            if (!isRepo) {
                return { success: false, error: 'Not a git repository' };
            }
            const log = await this.git.log({
                maxCount: options?.maxCount || 10,
            });
            const entries = log.all.map(entry => ({
                hash: entry.hash.substring(0, 7),
                date: new Date(entry.date).toLocaleDateString(),
                message: entry.message,
                author: entry.author_name,
            }));
            const output = entries.map(e => `${e.hash} - ${e.message} (${e.author}, ${e.date})`).join('\n');
            return { success: true, output, data: entries };
        }
        catch (error) {
            return { success: false, error: `Git log failed: ${error}` };
        }
    }
    /**
     * Get git diff
     */
    async gitDiff(options) {
        try {
            const isRepo = await this.git.checkIsRepo();
            if (!isRepo) {
                return { success: false, error: 'Not a git repository' };
            }
            let diff;
            if (options?.staged) {
                diff = await this.git.diff(['--cached', options.file || ''].filter(Boolean));
            }
            else {
                diff = await this.git.diff([options?.file || ''].filter(Boolean));
            }
            if (!diff.trim()) {
                return { success: true, output: 'No changes detected' };
            }
            return { success: true, output: diff };
        }
        catch (error) {
            return { success: false, error: `Git diff failed: ${error}` };
        }
    }
    /**
     * Get git branches
     */
    async gitBranches() {
        try {
            const isRepo = await this.git.checkIsRepo();
            if (!isRepo) {
                return { success: false, error: 'Not a git repository' };
            }
            const branches = await this.git.branchLocal();
            const output = branches.all.map(b => b === branches.current ? `* ${b}` : `  ${b}`).join('\n');
            return {
                success: true,
                output,
                data: {
                    current: branches.current,
                    all: branches.all,
                }
            };
        }
        catch (error) {
            return { success: false, error: `Git branches failed: ${error}` };
        }
    }
    // ============================================
    // System Information Tools
    // ============================================
    /**
     * Get system information
     */
    getSystemInfo() {
        try {
            const info = {
                platform: `${os.platform()} (${os.release()})`,
                arch: os.arch(),
                nodeVersion: process.version,
                cpuCount: os.cpus().length,
                totalMemory: this.formatSize(os.totalmem()),
                freeMemory: this.formatSize(os.freemem()),
                uptime: this.formatUptime(os.uptime()),
                hostname: os.hostname(),
                username: os.userInfo().username,
                homeDir: os.homedir(),
                cwd: this.workingDir,
                shell: process.env.SHELL || process.env.ComSpec || 'unknown',
            };
            const output = Object.entries(info)
                .map(([key, value]) => `${this.formatKey(key)}: ${value}`)
                .join('\n');
            return { success: true, output, data: info };
        }
        catch (error) {
            return { success: false, error: `Failed to get system info: ${error}` };
        }
    }
    /**
     * Get environment variables (filtered for safety)
     */
    getEnvVars(filter) {
        try {
            const safeKeys = ['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TERM',
                'NODE_ENV', 'npm_package_name', 'npm_package_version'];
            let vars = {};
            if (filter) {
                // Filter by pattern
                const regex = new RegExp(filter, 'i');
                for (const [key, value] of Object.entries(process.env)) {
                    if (regex.test(key) && value) {
                        // Mask sensitive values
                        vars[key] = this.isSensitiveKey(key) ? '***' : value;
                    }
                }
            }
            else {
                // Show only safe keys
                for (const key of safeKeys) {
                    if (process.env[key]) {
                        vars[key] = process.env[key];
                    }
                }
            }
            const output = Object.entries(vars)
                .map(([key, value]) => `${key}=${value}`)
                .join('\n');
            return { success: true, output, data: vars };
        }
        catch (error) {
            return { success: false, error: `Failed to get env vars: ${error}` };
        }
    }
    /**
     * Get disk usage information
     */
    async getDiskUsage(targetPath) {
        try {
            const target = this.resolvePath(targetPath || '.');
            // Get directory size
            let totalSize = 0;
            let fileCount = 0;
            let dirCount = 0;
            const calculateSize = (dir) => {
                try {
                    const entries = fs.readdirSync(dir, { withFileTypes: true });
                    for (const entry of entries) {
                        const fullPath = path.join(dir, entry.name);
                        if (entry.isDirectory()) {
                            dirCount++;
                            if (!['node_modules', '.git'].includes(entry.name)) {
                                calculateSize(fullPath);
                            }
                        }
                        else {
                            fileCount++;
                            try {
                                totalSize += fs.statSync(fullPath).size;
                            }
                            catch { }
                        }
                    }
                }
                catch { }
            };
            calculateSize(target);
            const output = `
Directory: ${target}
Total Size: ${this.formatSize(totalSize)}
Files: ${fileCount}
Directories: ${dirCount}
`.trim();
            return {
                success: true,
                output,
                data: { totalSize, fileCount, dirCount }
            };
        }
        catch (error) {
            return { success: false, error: `Failed to get disk usage: ${error}` };
        }
    }
    // ============================================
    // Helper Methods
    // ============================================
    resolvePath(filePath) {
        if (path.isAbsolute(filePath)) {
            return filePath;
        }
        return path.join(this.workingDir, filePath);
    }
    formatSize(bytes) {
        const units = ['B', 'KB', 'MB', 'GB', 'TB'];
        let size = bytes;
        let unitIndex = 0;
        while (size >= 1024 && unitIndex < units.length - 1) {
            size /= 1024;
            unitIndex++;
        }
        return `${size.toFixed(1)} ${units[unitIndex]}`;
    }
    formatUptime(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const parts = [];
        if (days > 0)
            parts.push(`${days}d`);
        if (hours > 0)
            parts.push(`${hours}h`);
        if (minutes > 0)
            parts.push(`${minutes}m`);
        return parts.join(' ') || '< 1m';
    }
    formatKey(key) {
        return key
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, str => str.toUpperCase())
            .trim();
    }
    isSensitiveKey(key) {
        const sensitivePatterns = [
            /key/i, /secret/i, /password/i, /token/i, /auth/i,
            /credential/i, /private/i, /api_key/i,
        ];
        return sensitivePatterns.some(p => p.test(key));
    }
}
exports.ToolModule = ToolModule;
exports.toolModule = new ToolModule();
//# sourceMappingURL=ToolModule.js.map
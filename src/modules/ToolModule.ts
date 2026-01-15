// ============================================
// Tool Module - Advanced AI Tools
// ============================================
// Provides file reading, searching, git operations,
// and system information tools for the AI agent

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import fg from 'fast-glob';
import simpleGit, { SimpleGit, StatusResult } from 'simple-git';
import { logger } from '../utils/logger';

// ============================================
// Types
// ============================================

export interface ToolResult {
  success: boolean;
  data?: unknown;
  output?: string;
  error?: string;
}

export interface FileSearchResult {
  path: string;
  name: string;
  size: number;
  modified: Date;
  isDirectory: boolean;
}

export interface GrepResult {
  file: string;
  line: number;
  content: string;
  matchStart: number;
  matchEnd: number;
}

export interface GitStatus {
  branch: string;
  ahead: number;
  behind: number;
  staged: string[];
  modified: string[];
  deleted: string[];
  untracked: string[];
  conflicted: string[];
}

export interface GitLogEntry {
  hash: string;
  date: string;
  message: string;
  author: string;
}

export interface SystemInfo {
  platform: string;
  arch: string;
  nodeVersion: string;
  cpuCount: number;
  totalMemory: string;
  freeMemory: string;
  uptime: string;
  hostname: string;
  username: string;
  homeDir: string;
  cwd: string;
  shell: string;
}

// ============================================
// Tool Module Class
// ============================================

export class ToolModule {
  private workingDir: string;
  private git: SimpleGit;

  constructor() {
    this.workingDir = process.cwd();
    this.git = simpleGit(this.workingDir);
  }

  setWorkingDir(dir: string): void {
    this.workingDir = dir;
    this.git = simpleGit(dir);
  }

  // ============================================
  // File Reading Tools
  // ============================================

  /**
   * Read file content with optional line range
   */
  async readFile(filePath: string, options?: {
    startLine?: number;
    endLine?: number;
    encoding?: BufferEncoding;
  }): Promise<ToolResult> {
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
    } catch (error) {
      return { success: false, error: `Failed to read file: ${error}` };
    }
  }

  private async readLargeFile(filePath: string, options?: {
    startLine?: number;
    endLine?: number;
    encoding?: BufferEncoding;
  }): Promise<ToolResult> {
    return new Promise((resolve) => {
      const lines: string[] = [];
      const startLine = (options?.startLine || 1) - 1;
      const endLine = options?.endLine || startLine + 1000;
      let currentLine = 0;

      const stream = fs.createReadStream(filePath, { encoding: options?.encoding || 'utf-8' });
      let buffer = '';

      stream.on('data', (chunk: Buffer | string) => {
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
  async searchFiles(pattern: string, options?: {
    maxResults?: number;
    ignore?: string[];
  }): Promise<ToolResult> {
    try {
      const defaultIgnore = [
        '**/node_modules/**',
        '**/.git/**',
        '**/dist/**',
        '**/build/**',
        '**/.next/**',
        '**/coverage/**',
      ];

      const files = await fg(pattern, {
        cwd: this.workingDir,
        ignore: [...defaultIgnore, ...(options?.ignore || [])],
        dot: true,
        onlyFiles: false,
        stats: true,
        absolute: false,
      });

      const results: FileSearchResult[] = files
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
    } catch (error) {
      return { success: false, error: `File search failed: ${error}` };
    }
  }

  /**
   * Search for content within files (grep-like)
   */
  async grepFiles(searchPattern: string, filePattern?: string, options?: {
    caseSensitive?: boolean;
    maxResults?: number;
    contextLines?: number;
  }): Promise<ToolResult> {
    try {
      const files = await fg(filePattern || '**/*', {
        cwd: this.workingDir,
        ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
        onlyFiles: true,
        absolute: true,
      });

      const results: GrepResult[] = [];
      const maxResults = options?.maxResults || 100;
      const flags = options?.caseSensitive ? 'g' : 'gi';
      const regex = new RegExp(searchPattern, flags);

      for (const filePath of files) {
        if (results.length >= maxResults) break;

        try {
          // Skip binary files
          const buffer = Buffer.alloc(512);
          const fd = fs.openSync(filePath, 'r');
          fs.readSync(fd, buffer, 0, 512, 0);
          fs.closeSync(fd);
          if (buffer.includes(0)) continue;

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
        } catch {
          // Skip unreadable files
        }
      }

      return {
        success: true,
        output: results.map(r => `${r.file}:${r.line}: ${r.content}`).join('\n'),
        data: { count: results.length, results }
      };
    } catch (error) {
      return { success: false, error: `Grep failed: ${error}` };
    }
  }

  /**
   * Get file/directory tree structure
   */
  async getTree(dirPath?: string, options?: {
    maxDepth?: number;
    maxFiles?: number;
  }): Promise<ToolResult> {
    try {
      const targetDir = this.resolvePath(dirPath || '.');
      const maxDepth = options?.maxDepth || 3;
      const maxFiles = options?.maxFiles || 100;
      let fileCount = 0;

      const buildTree = (dir: string, depth: number, prefix: string): string[] => {
        if (depth > maxDepth || fileCount >= maxFiles) return [];
        
        const lines: string[] = [];
        let entries: fs.Dirent[];
        
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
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
        entries = entries.filter(e => 
          !['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(e.name)
        );

        entries.forEach((entry, index) => {
          if (fileCount >= maxFiles) return;
          
          const isLast = index === entries.length - 1;
          const connector = isLast ? '└── ' : '├── ';
          const icon = entry.isDirectory() ? '📁' : '📄';
          
          lines.push(`${prefix}${connector}${icon} ${entry.name}`);
          fileCount++;

          if (entry.isDirectory()) {
            const newPrefix = prefix + (isLast ? '    ' : '│   ');
            const subLines = buildTree(
              path.join(dir, entry.name),
              depth + 1,
              newPrefix
            );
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
    } catch (error) {
      return { success: false, error: `Failed to build tree: ${error}` };
    }
  }

  // ============================================
  // Git Tools
  // ============================================

  /**
   * Get git repository status
   */
  async gitStatus(): Promise<ToolResult> {
    try {
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return { success: false, error: 'Not a git repository' };
      }

      const status: StatusResult = await this.git.status();
      const gitStatus: GitStatus = {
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
      if (gitStatus.ahead > 0) output += ` (ahead by ${gitStatus.ahead})`;
      if (gitStatus.behind > 0) output += ` (behind by ${gitStatus.behind})`;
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
    } catch (error) {
      return { success: false, error: `Git status failed: ${error}` };
    }
  }

  /**
   * Get git log
   */
  async gitLog(options?: { maxCount?: number }): Promise<ToolResult> {
    try {
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return { success: false, error: 'Not a git repository' };
      }

      const log = await this.git.log({
        maxCount: options?.maxCount || 10,
      });

      const entries: GitLogEntry[] = log.all.map(entry => ({
        hash: entry.hash.substring(0, 7),
        date: new Date(entry.date).toLocaleDateString(),
        message: entry.message,
        author: entry.author_name,
      }));

      const output = entries.map(e => 
        `${e.hash} - ${e.message} (${e.author}, ${e.date})`
      ).join('\n');

      return { success: true, output, data: entries };
    } catch (error) {
      return { success: false, error: `Git log failed: ${error}` };
    }
  }

  /**
   * Get git diff
   */
  async gitDiff(options?: { staged?: boolean; file?: string }): Promise<ToolResult> {
    try {
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return { success: false, error: 'Not a git repository' };
      }

      let diff: string;
      if (options?.staged) {
        diff = await this.git.diff(['--cached', options.file || ''].filter(Boolean));
      } else {
        diff = await this.git.diff([options?.file || ''].filter(Boolean));
      }

      if (!diff.trim()) {
        return { success: true, output: 'No changes detected' };
      }

      return { success: true, output: diff };
    } catch (error) {
      return { success: false, error: `Git diff failed: ${error}` };
    }
  }

  /**
   * Get git branches
   */
  async gitBranches(): Promise<ToolResult> {
    try {
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return { success: false, error: 'Not a git repository' };
      }

      const branches = await this.git.branchLocal();
      const output = branches.all.map(b => 
        b === branches.current ? `* ${b}` : `  ${b}`
      ).join('\n');

      return { 
        success: true, 
        output,
        data: {
          current: branches.current,
          all: branches.all,
        }
      };
    } catch (error) {
      return { success: false, error: `Git branches failed: ${error}` };
    }
  }

  // ============================================
  // System Information Tools
  // ============================================

  /**
   * Get system information
   */
  getSystemInfo(): ToolResult {
    try {
      const info: SystemInfo = {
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
    } catch (error) {
      return { success: false, error: `Failed to get system info: ${error}` };
    }
  }

  /**
   * Get environment variables (filtered for safety)
   */
  getEnvVars(filter?: string): ToolResult {
    try {
      const safeKeys = ['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TERM', 
        'NODE_ENV', 'npm_package_name', 'npm_package_version'];
      
      let vars: Record<string, string> = {};
      
      if (filter) {
        // Filter by pattern
        const regex = new RegExp(filter, 'i');
        for (const [key, value] of Object.entries(process.env)) {
          if (regex.test(key) && value) {
            // Mask sensitive values
            vars[key] = this.isSensitiveKey(key) ? '***' : value;
          }
        }
      } else {
        // Show only safe keys
        for (const key of safeKeys) {
          if (process.env[key]) {
            vars[key] = process.env[key]!;
          }
        }
      }

      const output = Object.entries(vars)
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');

      return { success: true, output, data: vars };
    } catch (error) {
      return { success: false, error: `Failed to get env vars: ${error}` };
    }
  }

  /**
   * Get disk usage information
   */
  async getDiskUsage(targetPath?: string): Promise<ToolResult> {
    try {
      const target = this.resolvePath(targetPath || '.');
      
      // Get directory size
      let totalSize = 0;
      let fileCount = 0;
      let dirCount = 0;

      const calculateSize = (dir: string) => {
        try {
          const entries = fs.readdirSync(dir, { withFileTypes: true });
          for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              dirCount++;
              if (!['node_modules', '.git'].includes(entry.name)) {
                calculateSize(fullPath);
              }
            } else {
              fileCount++;
              try {
                totalSize += fs.statSync(fullPath).size;
              } catch {}
            }
          }
        } catch {}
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
    } catch (error) {
      return { success: false, error: `Failed to get disk usage: ${error}` };
    }
  }

  // ============================================
  // Helper Methods
  // ============================================

  private resolvePath(filePath: string): string {
    if (path.isAbsolute(filePath)) {
      return filePath;
    }
    return path.join(this.workingDir, filePath);
  }

  private formatSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  private formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    
    return parts.join(' ') || '< 1m';
  }

  private formatKey(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  private isSensitiveKey(key: string): boolean {
    const sensitivePatterns = [
      /key/i, /secret/i, /password/i, /token/i, /auth/i,
      /credential/i, /private/i, /api_key/i,
    ];
    return sensitivePatterns.some(p => p.test(key));
  }
}

export const toolModule = new ToolModule();

"use strict";
// ============================================
// Code Module - File and code operations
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
exports.codeModule = exports.CodeModule = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const logger_1 = require("../utils/logger");
const helpers_1 = require("../utils/helpers");
const WorkflowTracker_1 = require("../core/WorkflowTracker");
// Similarity threshold for fuzzy matching (0-1)
const FUZZY_THRESHOLD = 0.85;
class CodeModule {
    workingDir;
    constructor(workingDir = process.cwd()) {
        this.workingDir = workingDir;
    }
    setWorkingDir(dir) {
        this.workingDir = dir;
    }
    getWorkingDir() {
        return this.workingDir;
    }
    resolvePath(filePath) {
        if (path.isAbsolute(filePath)) {
            return filePath;
        }
        return path.join(this.workingDir, filePath);
    }
    async createFolder(folderPath) {
        const resolved = this.resolvePath(folderPath);
        WorkflowTracker_1.workflowTracker.creatingFolder(folderPath);
        try {
            if (!(0, helpers_1.isValidPath)(resolved)) {
                WorkflowTracker_1.workflowTracker.folderCreated(folderPath, false);
                return { success: false, error: 'Invalid path' };
            }
            fs.mkdirSync(resolved, { recursive: true });
            WorkflowTracker_1.workflowTracker.folderCreated(folderPath, true);
            logger_1.logger.success(`Created folder: ${resolved}`);
            return { success: true, output: `Created folder: ${resolved}` };
        }
        catch (error) {
            WorkflowTracker_1.workflowTracker.folderCreated(folderPath, false);
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to create folder: ${message}`);
            return { success: false, error: message };
        }
    }
    async createFile(filePath, content) {
        const resolved = this.resolvePath(filePath);
        const filename = path.basename(filePath);
        WorkflowTracker_1.workflowTracker.creatingFile(filename);
        try {
            if (!(0, helpers_1.isValidPath)(resolved)) {
                WorkflowTracker_1.workflowTracker.fileCreated(filename, false);
                return { success: false, error: 'Invalid path' };
            }
            // Ensure directory exists
            const dir = path.dirname(resolved);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(resolved, content, 'utf-8');
            WorkflowTracker_1.workflowTracker.fileCreated(filename, true);
            logger_1.logger.success(`Created file: ${resolved}`);
            return { success: true, output: `Created file: ${resolved}` };
        }
        catch (error) {
            WorkflowTracker_1.workflowTracker.fileCreated(filename, false);
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to create file: ${message}`);
            return { success: false, error: message };
        }
    }
    async readFile(filePath) {
        const resolved = this.resolvePath(filePath);
        try {
            if (!fs.existsSync(resolved)) {
                return { success: false, error: 'File not found' };
            }
            const content = fs.readFileSync(resolved, 'utf-8');
            return { success: true, output: content };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to read file: ${message}`);
            return { success: false, error: message };
        }
    }
    /**
     * Edit file with multi-stage fuzzy matching
     */
    async editFile(filePath, oldContent, newContent) {
        const resolved = this.resolvePath(filePath);
        const filename = path.basename(filePath);
        try {
            if (!fs.existsSync(resolved)) {
                return { success: false, error: 'File not found' };
            }
            let content = fs.readFileSync(resolved, 'utf-8');
            // Stage 1: Exact match
            if (content.includes(oldContent)) {
                content = content.replace(oldContent, newContent);
                fs.writeFileSync(resolved, content, 'utf-8');
                logger_1.logger.success(`Edited file (exact match): ${resolved}`);
                return { success: true, output: `Edited file: ${resolved}` };
            }
            // Stage 2: Trim whitespace match
            const trimmedOld = oldContent.trim();
            const trimmedMatch = this.findTrimmedMatch(content, trimmedOld);
            if (trimmedMatch) {
                content = content.replace(trimmedMatch, newContent);
                fs.writeFileSync(resolved, content, 'utf-8');
                logger_1.logger.success(`Edited file (trimmed match): ${resolved}`);
                return { success: true, output: `Edited file: ${resolved}` };
            }
            // Stage 3: Normalized whitespace match
            const normalizedOld = this.normalizeWhitespace(oldContent);
            const normalizedMatch = this.findNormalizedMatch(content, normalizedOld);
            if (normalizedMatch) {
                content = content.replace(normalizedMatch, newContent);
                fs.writeFileSync(resolved, content, 'utf-8');
                logger_1.logger.success(`Edited file (normalized match): ${resolved}`);
                return { success: true, output: `Edited file: ${resolved}` };
            }
            // Stage 4: Fuzzy search
            const fuzzyMatch = this.findFuzzyMatch(content, oldContent);
            if (fuzzyMatch) {
                content = content.replace(fuzzyMatch.match, newContent);
                fs.writeFileSync(resolved, content, 'utf-8');
                logger_1.logger.success(`Edited file (fuzzy match, ${Math.round(fuzzyMatch.similarity * 100)}% similar): ${resolved}`);
                return {
                    success: true,
                    output: `Edited file: ${resolved} (fuzzy match: ${Math.round(fuzzyMatch.similarity * 100)}% similar)`
                };
            }
            // Stage 5: Line-based fuzzy match
            const lineMatch = this.findLineBasedMatch(content, oldContent);
            if (lineMatch) {
                content = content.replace(lineMatch.match, newContent);
                fs.writeFileSync(resolved, content, 'utf-8');
                logger_1.logger.success(`Edited file (line-based match): ${resolved}`);
                return { success: true, output: `Edited file: ${resolved} (line-based match)` };
            }
            return {
                success: false,
                error: `Old content not found in file. Tried: exact, trimmed, normalized, fuzzy (${FUZZY_THRESHOLD * 100}% threshold), and line-based matching.`
            };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to edit file: ${message}`);
            return { success: false, error: message };
        }
    }
    /**
     * Find match with trimmed whitespace
     */
    findTrimmedMatch(content, trimmedOld) {
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            // Try to find consecutive lines that match when trimmed
            for (let len = 1; len <= Math.min(50, lines.length - i); len++) {
                const segment = lines.slice(i, i + len).join('\n');
                if (segment.trim() === trimmedOld) {
                    return segment;
                }
            }
        }
        return null;
    }
    /**
     * Enhanced: Batch create multiple files at once
     */
    async batchCreate(files) {
        const results = [];
        let successCount = 0;
        for (const file of files) {
            const result = await this.createFile(file.path, file.content);
            results.push({
                path: file.path,
                success: result.success,
                error: result.error
            });
            if (result.success)
                successCount++;
        }
        const summary = `Batch created ${successCount}/${files.length} files`;
        logger_1.logger.info(summary);
        return {
            success: successCount === files.length,
            output: summary,
            error: successCount < files.length ?
                `Failed: ${results.filter(r => !r.success).map(r => r.path).join(', ')}` :
                undefined
        };
    }
    /**
     * Enhanced: Batch edit multiple files at once
     */
    async batchEdit(edits) {
        const results = [];
        let successCount = 0;
        for (const edit of edits) {
            const result = await this.editFile(edit.path, edit.oldContent, edit.newContent);
            results.push({
                path: edit.path,
                success: result.success,
                error: result.error
            });
            if (result.success)
                successCount++;
        }
        const summary = `Batch edited ${successCount}/${edits.length} files`;
        logger_1.logger.info(summary);
        return {
            success: successCount === edits.length,
            output: summary,
            error: successCount < edits.length ?
                `Failed: ${results.filter(r => !r.success).map(r => r.path).join(', ')}` :
                undefined
        };
    }
    /**
     * Enhanced: Batch delete multiple files
     */
    async batchDelete(paths) {
        const results = [];
        let successCount = 0;
        for (const filePath of paths) {
            try {
                const resolved = this.resolvePath(filePath);
                if (fs.existsSync(resolved)) {
                    fs.unlinkSync(resolved);
                    results.push({ path: filePath, success: true });
                    successCount++;
                    logger_1.logger.success(`Deleted: ${resolved}`);
                }
                else {
                    results.push({ path: filePath, success: false, error: 'File not found' });
                }
            }
            catch (error) {
                results.push({
                    path: filePath,
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
        const summary = `Batch deleted ${successCount}/${paths.length} files`;
        logger_1.logger.info(summary);
        return {
            success: successCount === paths.length,
            output: summary,
            error: successCount < paths.length ?
                `Failed: ${results.filter(r => !r.success).map(r => r.path).join(', ')}` :
                undefined
        };
    }
    /**
     * Normalize whitespace for comparison
     */
    normalizeWhitespace(text) {
        return text
            .replace(/\r\n/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n\s*\n/g, '\n')
            .trim();
    }
    /**
     * Find match with normalized whitespace
     */
    findNormalizedMatch(content, normalizedOld) {
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            for (let len = 1; len <= Math.min(100, lines.length - i); len++) {
                const segment = lines.slice(i, i + len).join('\n');
                if (this.normalizeWhitespace(segment) === normalizedOld) {
                    return segment;
                }
            }
        }
        return null;
    }
    /**
     * Find fuzzy match using similarity scoring
     */
    findFuzzyMatch(content, oldContent) {
        const lines = content.split('\n');
        const oldLines = oldContent.split('\n');
        const searchLength = oldLines.length;
        let bestMatch = null;
        // Slide window through content
        for (let i = 0; i <= lines.length - searchLength; i++) {
            const segment = lines.slice(i, i + searchLength).join('\n');
            const similarity = this.calculateSimilarity(segment, oldContent);
            if (similarity >= FUZZY_THRESHOLD) {
                if (!bestMatch || similarity > bestMatch.similarity) {
                    bestMatch = { match: segment, similarity };
                }
            }
        }
        // Also try with ±1-2 lines
        for (let i = 0; i < lines.length; i++) {
            for (let len = Math.max(1, searchLength - 2); len <= Math.min(searchLength + 2, lines.length - i); len++) {
                const segment = lines.slice(i, i + len).join('\n');
                const similarity = this.calculateSimilarity(segment, oldContent);
                if (similarity >= FUZZY_THRESHOLD) {
                    if (!bestMatch || similarity > bestMatch.similarity) {
                        bestMatch = { match: segment, similarity };
                    }
                }
            }
        }
        return bestMatch;
    }
    /**
     * Calculate string similarity using Levenshtein distance
     */
    calculateSimilarity(str1, str2) {
        const len1 = str1.length;
        const len2 = str2.length;
        if (len1 === 0 && len2 === 0)
            return 1;
        if (len1 === 0 || len2 === 0)
            return 0;
        // For very long strings, use a simplified comparison
        if (len1 > 5000 || len2 > 5000) {
            const normalized1 = this.normalizeWhitespace(str1);
            const normalized2 = this.normalizeWhitespace(str2);
            return normalized1 === normalized2 ? 1 : 0;
        }
        // Levenshtein distance
        const matrix = [];
        for (let i = 0; i <= len1; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= len2; j++) {
            matrix[0][j] = j;
        }
        for (let i = 1; i <= len1; i++) {
            for (let j = 1; j <= len2; j++) {
                const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
                matrix[i][j] = Math.min(matrix[i - 1][j] + 1, // deletion
                matrix[i][j - 1] + 1, // insertion
                matrix[i - 1][j - 1] + cost // substitution
                );
            }
        }
        const distance = matrix[len1][len2];
        const maxLen = Math.max(len1, len2);
        return 1 - distance / maxLen;
    }
    /**
     * Find match based on key lines
     */
    findLineBasedMatch(content, oldContent) {
        const contentLines = content.split('\n');
        const oldLines = oldContent.split('\n').filter(l => l.trim().length > 0);
        if (oldLines.length === 0)
            return null;
        // Find anchor lines (most unique lines in oldContent)
        const anchorLine = oldLines
            .sort((a, b) => b.trim().length - a.trim().length)[0]
            .trim();
        // Search for anchor in content
        for (let i = 0; i < contentLines.length; i++) {
            if (contentLines[i].trim() === anchorLine) {
                // Found anchor, try to match surrounding lines
                const oldIndex = oldLines.findIndex(l => l.trim() === anchorLine);
                const startIndex = Math.max(0, i - oldIndex);
                const endIndex = Math.min(contentLines.length, startIndex + oldLines.length);
                const segment = contentLines.slice(startIndex, endIndex).join('\n');
                const similarity = this.calculateSimilarity(this.normalizeWhitespace(segment), this.normalizeWhitespace(oldContent));
                if (similarity >= FUZZY_THRESHOLD) {
                    return { match: segment };
                }
            }
        }
        return null;
    }
    async deleteFile(filePath) {
        const resolved = this.resolvePath(filePath);
        try {
            if (!fs.existsSync(resolved)) {
                return { success: false, error: 'File not found' };
            }
            fs.unlinkSync(resolved);
            logger_1.logger.success(`Deleted file: ${resolved}`);
            return { success: true, output: `Deleted file: ${resolved}` };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to delete file: ${message}`);
            return { success: false, error: message };
        }
    }
    async listFiles(dirPath = '.') {
        const resolved = this.resolvePath(dirPath);
        try {
            if (!fs.existsSync(resolved)) {
                return { success: false, error: 'Directory not found' };
            }
            const items = fs.readdirSync(resolved, { withFileTypes: true });
            const output = items
                .map(item => {
                const prefix = item.isDirectory() ? '[DIR]  ' : '[FILE] ';
                return prefix + item.name;
            })
                .join('\n');
            return { success: true, output };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger_1.logger.error(`Failed to list files: ${message}`);
            return { success: false, error: message };
        }
    }
    async fileExists(filePath) {
        const resolved = this.resolvePath(filePath);
        return fs.existsSync(resolved);
    }
    async getFileInfo(filePath) {
        const resolved = this.resolvePath(filePath);
        try {
            if (!fs.existsSync(resolved)) {
                return { success: false, error: 'File not found' };
            }
            const stats = fs.statSync(resolved);
            const info = {
                path: resolved,
                size: stats.size,
                isDirectory: stats.isDirectory(),
                isFile: stats.isFile(),
                created: stats.birthtime,
                modified: stats.mtime,
            };
            return { success: true, output: JSON.stringify(info, null, 2) };
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: message };
        }
    }
}
exports.CodeModule = CodeModule;
exports.codeModule = new CodeModule();
//# sourceMappingURL=CodeModule.js.map
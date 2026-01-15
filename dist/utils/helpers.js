"use strict";
// ============================================
// Helper Utilities
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateId = generateId;
exports.sleep = sleep;
exports.truncateString = truncateString;
exports.formatBytes = formatBytes;
exports.formatDuration = formatDuration;
exports.isValidPath = isValidPath;
exports.sanitizeFilename = sanitizeFilename;
exports.parseKeyValue = parseKeyValue;
exports.extractCodeBlocks = extractCodeBlocks;
exports.debounce = debounce;
exports.getOSShell = getOSShell;
const uuid_1 = require("uuid");
function generateId() {
    return (0, uuid_1.v4)();
}
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
function truncateString(str, maxLength) {
    if (str.length <= maxLength)
        return str;
    return str.substring(0, maxLength - 3) + '...';
}
function formatBytes(bytes) {
    if (bytes === 0)
        return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
function formatDuration(ms) {
    if (ms < 1000)
        return `${ms}ms`;
    if (ms < 60000)
        return `${(ms / 1000).toFixed(1)}s`;
    const minutes = Math.floor(ms / 60000);
    const seconds = ((ms % 60000) / 1000).toFixed(0);
    return `${minutes}m ${seconds}s`;
}
function isValidPath(path) {
    // Basic path validation
    const invalidChars = /[<>"|?*]/;
    return !invalidChars.test(path);
}
function sanitizeFilename(filename) {
    return filename.replace(/[<>:"/\\|?*]/g, '_');
}
function parseKeyValue(str) {
    const result = {};
    const regex = /--(\w+):([^\s]+)/g;
    let match;
    while ((match = regex.exec(str)) !== null) {
        result[match[1]] = match[2];
    }
    return result;
}
function extractCodeBlocks(text) {
    const regex = /```(\w*)\n([\s\S]*?)```/g;
    const blocks = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
        blocks.push({
            language: match[1] || 'text',
            code: match[2].trim()
        });
    }
    return blocks;
}
function debounce(func, wait) {
    let timeout = null;
    return (...args) => {
        if (timeout)
            clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
    };
}
function getOSShell() {
    const platform = process.platform;
    if (platform === 'win32') {
        return 'powershell';
    }
    return 'bash';
}
//# sourceMappingURL=helpers.js.map
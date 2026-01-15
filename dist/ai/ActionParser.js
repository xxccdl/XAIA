"use strict";
// ============================================
// Action Parser - Enhanced action parsing system
// ============================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.actionParser = exports.ActionParser = void 0;
class ActionParser {
    /**
     * Parse actions using strict mode first, then loose mode as fallback
     */
    parse(response) {
        // Try strict parsing first
        let actions = this.parseStrict(response);
        if (actions.length === 0) {
            // Fallback to loose parsing
            actions = this.parseLoose(response);
        }
        // Deduplicate actions
        return this.deduplicateActions(actions);
    }
    /**
     * Strict parsing - exact format matching
     */
    parseStrict(response) {
        const actions = [];
        let match;
        // Parse mkdir (create folder) - strict
        const mkdirRegex = /<xaia:mkdir\s+path=["']([^"']+)["']\s*\/>/g;
        while ((match = mkdirRegex.exec(response)) !== null) {
            actions.push({ type: 'create_folder', path: match[1].trim(), confidence: 1 });
        }
        // Parse write (create file) - strict
        const writeRegex = /<xaia:write\s+path=["']([^"']+)["']>([\s\S]*?)<\/xaia:write>/g;
        while ((match = writeRegex.exec(response)) !== null) {
            actions.push({ type: 'create_file', path: match[1].trim(), content: match[2], confidence: 1 });
        }
        // Parse edit (edit file) - strict
        const editRegex = /<xaia:edit\s+path=["']([^"']+)["']>\s*<old>([\s\S]*?)<\/old>\s*<new>([\s\S]*?)<\/new>\s*<\/xaia:edit>/g;
        while ((match = editRegex.exec(response)) !== null) {
            actions.push({
                type: 'edit_file',
                path: match[1].trim(),
                oldContent: match[2],
                newContent: match[3],
                confidence: 1
            });
        }
        // Parse exec (run command) - strict
        const execRegex = /<xaia:exec>([\s\S]*?)<\/xaia:exec>/g;
        while ((match = execRegex.exec(response)) !== null) {
            actions.push({ type: 'run_command', command: match[1].trim(), confidence: 1 });
        }
        // Parse search (web search) - strict
        const searchRegex = /<xaia:search>([\s\S]*?)<\/xaia:search>/g;
        while ((match = searchRegex.exec(response)) !== null) {
            actions.push({ type: 'search_web', query: match[1].trim(), confidence: 1 });
        }
        // Parse fetch (read web page) - strict
        const fetchRegex = /<xaia:fetch\s+url=["']([^"']+)["']\s*\/>/g;
        while ((match = fetchRegex.exec(response)) !== null) {
            actions.push({ type: 'read_web', url: match[1].trim(), confidence: 1 });
        }
        // Parse todo - strict
        const todoRegex = /<xaia:todo>([\s\S]*?)<\/xaia:todo>/g;
        while ((match = todoRegex.exec(response)) !== null) {
            actions.push({ type: 'todo_create', content: match[1].trim(), confidence: 1 });
        }
        // Parse todo update - strict
        const todoUpdateRegex = /<xaia:todo-update\s+id=["']([^"']+)['"]\s+status=["'](waiting|working|done)["']\s*\/?>/g;
        while ((match = todoUpdateRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_update',
                id: match[1],
                status: match[2],
                confidence: 1
            });
        }
        // Parse todo delete - strict
        const todoDeleteRegex = /<xaia:todo-delete\s+id=["']([^"']+)["']\s*\/>/g;
        while ((match = todoDeleteRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_delete',
                id: match[1],
                confidence: 1
            });
        }
        // ============================================
        // New Tool Parsers
        // ============================================
        // Parse read (read file) - strict
        const readRegex = /<xaia:read\s+path=["']([^"']+)["'](?:\s+start=["'](\d+)["'])?(?:\s+end=["'](\d+)["'])?\s*\/>/g;
        while ((match = readRegex.exec(response)) !== null) {
            actions.push({
                type: 'read_file',
                path: match[1].trim(),
                startLine: match[2] ? parseInt(match[2]) : undefined,
                endLine: match[3] ? parseInt(match[3]) : undefined,
                confidence: 1
            });
        }
        // Parse find (file search) - strict
        const findRegex = /<xaia:find\s+pattern=["']([^"']+)["'](?:\s+max=["'](\d+)["'])?\s*\/>/g;
        while ((match = findRegex.exec(response)) !== null) {
            actions.push({
                type: 'find_files',
                pattern: match[1].trim(),
                confidence: 1
            });
        }
        // Parse grep (content search) - strict
        const grepRegex = /<xaia:grep\s+pattern=["']([^"']+)["'](?:\s+path=["']([^"']+)["'])?\s*\/>/g;
        while ((match = grepRegex.exec(response)) !== null) {
            actions.push({
                type: 'grep_files',
                pattern: match[1].trim(),
                path: match[2] ? match[2].trim() : undefined,
                confidence: 1
            });
        }
        // Parse git - strict
        const gitRegex = /<xaia:git\s+action=["'](\w+)["'](?:\s+message=["']([^"']+)["'])?(?:\s+limit=["'](\d+)["'])?(?:\s+staged=["'](true|false)["'])?(?:\s+file=["']([^"']+)["'])?\s*\/>/g;
        while ((match = gitRegex.exec(response)) !== null) {
            actions.push({
                type: 'git_action',
                gitAction: match[1],
                gitMessage: match[2] || undefined,
                gitLimit: match[3] ? parseInt(match[3]) : undefined,
                staged: match[4] === 'true',
                path: match[5] || undefined,
                confidence: 1
            });
        }
        // Parse sysinfo - strict
        const sysInfoRegex = /<xaia:sysinfo\s+type=["'](\w+)["'](?:\s+key=["']([^"']+)["'])?(?:\s+path=["']([^"']+)["'])?(?:\s+depth=["'](\d+)["'])?\s*\/>/g;
        while ((match = sysInfoRegex.exec(response)) !== null) {
            actions.push({
                type: 'sys_info',
                sysInfoType: match[1],
                envKey: match[2] || undefined,
                path: match[3] || undefined,
                depth: match[4] ? parseInt(match[4]) : undefined,
                confidence: 1
            });
        }
        // ============================================
        // Enhanced: Batch Operations Parsers
        // ============================================
        // Parse batch-create
        const batchCreateRegex = /<xaia:batch-create>([\s\S]*?)<\/xaia:batch-create>/g;
        while ((match = batchCreateRegex.exec(response)) !== null) {
            const filesContent = match[1];
            const fileRegex = /<file\s+path=["']([^"']+)["']>([\s\S]*?)<\/file>/g;
            const files = [];
            let fileMatch;
            while ((fileMatch = fileRegex.exec(filesContent)) !== null) {
                files.push({
                    path: fileMatch[1].trim(),
                    content: fileMatch[2]
                });
            }
            if (files.length > 0) {
                actions.push({ type: 'batch_create', files, confidence: 1 });
            }
        }
        // Parse batch-edit
        const batchEditRegex = /<xaia:batch-edit>([\s\S]*?)<\/xaia:batch-edit>/g;
        while ((match = batchEditRegex.exec(response)) !== null) {
            const filesContent = match[1];
            const fileRegex = /<file\s+path=["']([^"']+)["']>\s*<old>([\s\S]*?)<\/old>\s*<new>([\s\S]*?)<\/new>\s*<\/file>/g;
            const files = [];
            let fileMatch;
            while ((fileMatch = fileRegex.exec(filesContent)) !== null) {
                files.push({
                    path: fileMatch[1].trim(),
                    oldContent: fileMatch[2],
                    newContent: fileMatch[3]
                });
            }
            if (files.length > 0) {
                actions.push({ type: 'batch_edit', files, confidence: 1 });
            }
        }
        // Parse batch-delete
        const batchDeleteRegex = /<xaia:batch-delete>([\s\S]*?)<\/xaia:batch-delete>/g;
        while ((match = batchDeleteRegex.exec(response)) !== null) {
            const pathsContent = match[1];
            const pathRegex = /<file\s+path=["']([^"']+)["']\s*\/>/g;
            const files = [];
            let pathMatch;
            while ((pathMatch = pathRegex.exec(pathsContent)) !== null) {
                files.push({ path: pathMatch[1].trim() });
            }
            if (files.length > 0) {
                actions.push({ type: 'batch_delete', files, confidence: 1 });
            }
        }
        return actions;
    }
    /**
     * Loose parsing - handles format variations
     */
    parseLoose(response) {
        const actions = [];
        let match;
        // Loose mkdir - handles various quote styles and spacing
        const mkdirLooseRegex = /<xaia:mkdir\s+path\s*=\s*['""`]([^'""`]+)['""`]\s*\/?>/gi;
        while ((match = mkdirLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'create_folder', path: match[1].trim(), confidence: 0.9 });
        }
        // Loose write - handles unclosed tags and format variations
        const writeLooseRegex = /<xaia:write\s+path\s*=\s*['""`]([^'""`]+)['""`]\s*>([\s\S]*?)(?:<\/xaia:write>|$)/gi;
        while ((match = writeLooseRegex.exec(response)) !== null) {
            const content = match[2].replace(/<\/xaia:write>$/i, '');
            actions.push({ type: 'create_file', path: match[1].trim(), content, confidence: 0.85 });
        }
        // Loose edit - handles spacing variations
        const editLooseRegex = /<xaia:edit\s+path\s*=\s*['""`]([^'""`]+)['""`]\s*>\s*<old\s*>([\s\S]*?)<\/old\s*>\s*<new\s*>([\s\S]*?)<\/new\s*>\s*<\/xaia:edit>/gi;
        while ((match = editLooseRegex.exec(response)) !== null) {
            actions.push({
                type: 'edit_file',
                path: match[1].trim(),
                oldContent: match[2],
                newContent: match[3],
                confidence: 0.85
            });
        }
        // Loose exec - handles whitespace
        const execLooseRegex = /<xaia:exec\s*>([\s\S]*?)<\/xaia:exec\s*>/gi;
        while ((match = execLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'run_command', command: match[1].trim(), confidence: 0.9 });
        }
        // Loose search
        const searchLooseRegex = /<xaia:search\s*>([\s\S]*?)<\/xaia:search\s*>/gi;
        while ((match = searchLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'search_web', query: match[1].trim(), confidence: 0.9 });
        }
        // Loose fetch - handles various URL formats
        const fetchLooseRegex = /<xaia:fetch\s+url\s*=\s*['""`]([^'""`]+)['""`]\s*\/?>/gi;
        while ((match = fetchLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'read_web', url: match[1].trim(), confidence: 0.9 });
        }
        // Loose todo
        const todoLooseRegex = /<xaia:todo\s*>([\s\S]*?)<\/xaia:todo\s*>/gi;
        while ((match = todoLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'todo_create', content: match[1].trim(), confidence: 0.9 });
        }
        // Loose todo update
        const todoUpdateLooseRegex = /<xaia:todo-update\s+id\s*=\s*['"`]([^'"`]*)['"`]\s+status\s*=\s*['"`](waiting|working|done)['"`]\s*\/?>/gi;
        while ((match = todoUpdateLooseRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_update',
                id: match[1],
                status: match[2],
                confidence: 0.9
            });
        }
        // Loose todo delete
        const todoDeleteLooseRegex = /<xaia:todo-delete\s+id\s*=\s*['"`]([^'"`]*)['"`]\s*\/?>/gi;
        while ((match = todoDeleteLooseRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_delete',
                id: match[1],
                confidence: 0.9
            });
        }
        // ============================================
        // New Tool Parsers - Loose
        // ============================================
        // Loose read
        const readLooseRegex = /<xaia:read\s+path\s*=\s*['"`]([^'"`]*)['"`](?:\s+start\s*=\s*['"`](\d+)['"`])?(?:\s+end\s*=\s*['"`](\d+)['"`])?\s*\/?>/gi;
        while ((match = readLooseRegex.exec(response)) !== null) {
            actions.push({
                type: 'read_file',
                path: match[1].trim(),
                startLine: match[2] ? parseInt(match[2]) : undefined,
                endLine: match[3] ? parseInt(match[3]) : undefined,
                confidence: 0.9
            });
        }
        // Loose find
        const findLooseRegex = /<xaia:find\s+pattern\s*=\s*['"`]([^'"`]*)['"`]\s*\/?>/gi;
        while ((match = findLooseRegex.exec(response)) !== null) {
            actions.push({ type: 'find_files', pattern: match[1].trim(), confidence: 0.9 });
        }
        // Loose grep
        const grepLooseRegex = /<xaia:grep\s+pattern\s*=\s*['"`]([^'"`]*)['"`](?:\s+path\s*=\s*['"`]([^'"`]*)['"`])?\s*\/?>/gi;
        while ((match = grepLooseRegex.exec(response)) !== null) {
            actions.push({
                type: 'grep_files',
                pattern: match[1].trim(),
                path: match[2] ? match[2].trim() : undefined,
                confidence: 0.9
            });
        }
        // Loose git
        const gitLooseRegex = /<xaia:git\s+action\s*=\s*['"`](\w+)['"`](?:\s+\w+\s*=\s*['"`][^'"`]*['"`])*\s*\/?>/gi;
        while ((match = gitLooseRegex.exec(response)) !== null) {
            const fullTag = match[0];
            const messageMatch = fullTag.match(/message\s*=\s*['"`]([^'"`]*)['"`]/i);
            const limitMatch = fullTag.match(/limit\s*=\s*['"`](\d+)['"`]/i);
            const stagedMatch = fullTag.match(/staged\s*=\s*['"`](true|false)['"`]/i);
            const fileMatch = fullTag.match(/file\s*=\s*['"`]([^'"`]*)['"`]/i);
            actions.push({
                type: 'git_action',
                gitAction: match[1],
                gitMessage: messageMatch ? messageMatch[1] : undefined,
                gitLimit: limitMatch ? parseInt(limitMatch[1]) : undefined,
                staged: stagedMatch ? stagedMatch[1] === 'true' : undefined,
                path: fileMatch ? fileMatch[1] : undefined,
                confidence: 0.85
            });
        }
        // Loose sysinfo
        const sysInfoLooseRegex = /<xaia:sysinfo\s+type\s*=\s*['"`](\w+)['"`](?:\s+\w+\s*=\s*['"`][^'"`]*['"`])*\s*\/?>/gi;
        while ((match = sysInfoLooseRegex.exec(response)) !== null) {
            const fullTag = match[0];
            const keyMatch = fullTag.match(/key\s*=\s*['"`]([^'"`]*)['"`]/i);
            const pathMatch = fullTag.match(/path\s*=\s*['"`]([^'"`]*)['"`]/i);
            const depthMatch = fullTag.match(/depth\s*=\s*['"`](\d+)['"`]/i);
            actions.push({
                type: 'sys_info',
                sysInfoType: match[1],
                envKey: keyMatch ? keyMatch[1] : undefined,
                path: pathMatch ? pathMatch[1] : undefined,
                depth: depthMatch ? parseInt(depthMatch[1]) : undefined,
                confidence: 0.85
            });
        }
        // Legacy format support (backwards compatibility)
        actions.push(...this.parseLegacyFormats(response));
        return actions;
    }
    /**
     * Parse legacy action formats for backwards compatibility
     */
    parseLegacyFormats(response) {
        const actions = [];
        let match;
        // Legacy TODO format
        const todoCreateRegex = /\[TODO:create\]\s*(.+)/g;
        while ((match = todoCreateRegex.exec(response)) !== null) {
            actions.push({ type: 'todo_create', content: match[1].trim(), confidence: 0.8 });
        }
        const todoUpdateRegex = /\[TODO:update:(\w+)\]\s*(waiting|working|done)/g;
        while ((match = todoUpdateRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_update',
                id: match[1],
                status: match[2],
                confidence: 0.8
            });
        }
        // Add legacy todo delete support
        const todoDeleteRegex = /\[TODO:delete:(\w+)\]/g;
        while ((match = todoDeleteRegex.exec(response)) !== null) {
            actions.push({
                type: 'todo_delete',
                id: match[1],
                confidence: 0.8
            });
        }
        // Legacy folder creation format
        const folderRegex = /\[ACTION:create_folder\]\s*(.+)/g;
        while ((match = folderRegex.exec(response)) !== null) {
            actions.push({ type: 'create_folder', path: match[1].trim(), confidence: 0.7 });
        }
        // Legacy file creation with content
        const fileRegex = /\[ACTION:create_file\]\s*(.+?)\n```(?:\w*)\n([\s\S]*?)```/g;
        while ((match = fileRegex.exec(response)) !== null) {
            actions.push({ type: 'create_file', path: match[1].trim(), content: match[2], confidence: 0.7 });
        }
        // Legacy file editing
        const editRegex2 = /\[ACTION:edit_file\]\s*(.+?)\n```old\n([\s\S]*?)```\n```new\n([\s\S]*?)```/g;
        while ((match = editRegex2.exec(response)) !== null) {
            actions.push({
                type: 'edit_file',
                path: match[1].trim(),
                oldContent: match[2],
                newContent: match[3],
                confidence: 0.7
            });
        }
        // Legacy command execution
        const commandRegex2 = /\[ACTION:run_command\]\n```(?:bash|shell|cmd|powershell)?\n([\s\S]*?)```/g;
        while ((match = commandRegex2.exec(response)) !== null) {
            actions.push({ type: 'run_command', command: match[1].trim(), confidence: 0.7 });
        }
        // Legacy web search
        const searchRegex2 = /\[ACTION:search_web\]\s*(.+)/g;
        while ((match = searchRegex2.exec(response)) !== null) {
            actions.push({ type: 'search_web', query: match[1].trim(), confidence: 0.7 });
        }
        // Legacy web read
        const readWebRegex2 = /\[ACTION:read_web\]\s*(.+)/g;
        while ((match = readWebRegex2.exec(response)) !== null) {
            actions.push({ type: 'read_web', url: match[1].trim(), confidence: 0.7 });
        }
        return actions;
    }
    /**
     * Remove duplicate actions based on content
     */
    deduplicateActions(actions) {
        const seen = new Map();
        for (const action of actions) {
            const key = this.getActionKey(action);
            const existing = seen.get(key);
            // Keep the action with higher confidence
            if (!existing || (action.confidence || 0) > (existing.confidence || 0)) {
                seen.set(key, action);
            }
        }
        return Array.from(seen.values());
    }
    /**
     * Generate unique key for action deduplication
     */
    getActionKey(action) {
        switch (action.type) {
            case 'create_folder':
                return `folder:${action.path}`;
            case 'create_file':
                return `file:${action.path}`;
            case 'edit_file':
                return `edit:${action.path}:${(action.oldContent || '').substring(0, 50)}`;
            case 'run_command':
                return `cmd:${action.command}`;
            case 'search_web':
                return `search:${action.query}`;
            case 'read_web':
                return `fetch:${action.url}`;
            case 'todo_create':
                return `todo:${action.content}`;
            case 'todo_update':
                return `todo_update:${action.id}`;
            case 'todo_delete':
                return `todo_delete:${action.id}`;
            // New action types
            case 'read_file':
                return `read:${action.path}:${action.startLine || 0}`;
            case 'find_files':
                return `find:${action.pattern}`;
            case 'grep_files':
                return `grep:${action.pattern}:${action.path || '*'}`;
            case 'git_action':
                return `git:${action.gitAction}:${action.path || ''}`;
            case 'sys_info':
                return `sys:${action.sysInfoType}:${action.envKey || action.path || ''}`;
            default:
                return `unknown:${JSON.stringify(action)}`;
        }
    }
    /**
     * Check if a tag is an action tag
     */
    isActionTag(tag) {
        const actionPatterns = [
            /<xaia:(mkdir|write|edit|exec|search|fetch|todo|todo-delete|todo-update|read|find|grep|git|sysinfo)/i,
            /<\/xaia:(write|edit|exec|search|todo|todo-delete|todo-update)>/i,
            /\[ACTION:/,
            /\[TODO:/
        ];
        return actionPatterns.some(p => p.test(tag));
    }
    /**
     * Extract display info from action tag for UI
     */
    getToolDisplayInfo(tag) {
        // Don't show info for closing tags
        if (tag.includes('</'))
            return null;
        if (/xaia:mkdir/i.test(tag)) {
            const match = tag.match(/path\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Creating folder: ${match[1]}` : '[Tool] Creating folder...';
        }
        if (/xaia:write/i.test(tag)) {
            const match = tag.match(/path\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Writing file: ${match[1]}` : '[Tool] Writing file...';
        }
        if (/xaia:edit/i.test(tag)) {
            const match = tag.match(/path\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Editing file: ${match[1]}` : '[Tool] Editing file...';
        }
        if (/xaia:exec/i.test(tag)) {
            return '[Tool] Executing command...';
        }
        if (/xaia:search/i.test(tag)) {
            return '[Tool] Searching web...';
        }
        if (/xaia:fetch/i.test(tag)) {
            const match = tag.match(/url\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Fetching: ${match[1]}` : '[Tool] Fetching page...';
        }
        if (/xaia:todo/i.test(tag)) {
            return '[Tool] Creating todo...';
        }
        if (/xaia:todo-update/i.test(tag)) {
            return '[Tool] Updating todo...';
        }
        if (/xaia:todo-delete/i.test(tag)) {
            return '[Tool] Deleting todo...';
        }
        // New tools
        if (/xaia:read/i.test(tag)) {
            const match = tag.match(/path\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Reading: ${match[1]}` : '[Tool] Reading file...';
        }
        if (/xaia:find/i.test(tag)) {
            const match = tag.match(/pattern\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Finding: ${match[1]}` : '[Tool] Searching files...';
        }
        if (/xaia:grep/i.test(tag)) {
            const match = tag.match(/pattern\s*=\s*['"`]([^'"`]*)['"`]/i);
            return match ? `[Tool] Grep: ${match[1]}` : '[Tool] Searching content...';
        }
        if (/xaia:git/i.test(tag)) {
            const match = tag.match(/action\s*=\s*['"`](\w+)['"`]/i);
            return match ? `[Tool] Git ${match[1]}` : '[Tool] Git operation...';
        }
        if (/xaia:sysinfo/i.test(tag)) {
            const match = tag.match(/type\s*=\s*['"`](\w+)['"`]/i);
            return match ? `[Tool] System: ${match[1]}` : '[Tool] System info...';
        }
        return null;
    }
    /**
     * Validate action before execution
     */
    validateAction(action) {
        switch (action.type) {
            case 'create_folder':
                if (!action.path)
                    return { valid: false, error: 'Path is required for folder creation' };
                if (action.path.includes('..'))
                    return { valid: false, error: 'Path traversal not allowed' };
                break;
            case 'create_file':
                if (!action.path)
                    return { valid: false, error: 'Path is required for file creation' };
                if (action.content === undefined)
                    return { valid: false, error: 'Content is required for file creation' };
                break;
            case 'edit_file':
                if (!action.path)
                    return { valid: false, error: 'Path is required for file editing' };
                if (!action.oldContent)
                    return { valid: false, error: 'Old content is required for file editing' };
                if (action.newContent === undefined)
                    return { valid: false, error: 'New content is required for file editing' };
                break;
            case 'run_command':
                if (!action.command)
                    return { valid: false, error: 'Command is required' };
                break;
            case 'search_web':
                if (!action.query)
                    return { valid: false, error: 'Search query is required' };
                break;
            case 'read_web':
                if (!action.url)
                    return { valid: false, error: 'URL is required' };
                try {
                    new URL(action.url);
                }
                catch {
                    return { valid: false, error: 'Invalid URL format' };
                }
                break;
            case 'todo_create':
                if (!action.content)
                    return { valid: false, error: 'Todo content is required' };
                break;
            case 'todo_update':
                if (!action.id)
                    return { valid: false, error: 'Todo ID is required' };
                if (!action.status)
                    return { valid: false, error: 'Todo status is required' };
                break;
            case 'todo_delete':
                if (!action.id)
                    return { valid: false, error: 'Todo ID is required for deletion' };
                break;
            // New action validations
            case 'read_file':
                if (!action.path)
                    return { valid: false, error: 'Path is required for file reading' };
                break;
            case 'find_files':
                if (!action.pattern)
                    return { valid: false, error: 'Pattern is required for file search' };
                break;
            case 'grep_files':
                if (!action.pattern)
                    return { valid: false, error: 'Pattern is required for content search' };
                break;
            case 'git_action':
                if (!action.gitAction)
                    return { valid: false, error: 'Git action type is required' };
                if (!['status', 'log', 'diff', 'branches', 'commit'].includes(action.gitAction)) {
                    return { valid: false, error: `Unknown git action: ${action.gitAction}` };
                }
                if (action.gitAction === 'commit' && !action.gitMessage) {
                    return { valid: false, error: 'Commit message is required' };
                }
                break;
            case 'sys_info':
                if (!action.sysInfoType)
                    return { valid: false, error: 'System info type is required' };
                if (!['env', 'system', 'tree', 'disk'].includes(action.sysInfoType)) {
                    return { valid: false, error: `Unknown sysinfo type: ${action.sysInfoType}` };
                }
                break;
        }
        return { valid: true };
    }
}
exports.ActionParser = ActionParser;
exports.actionParser = new ActionParser();
//# sourceMappingURL=ActionParser.js.map
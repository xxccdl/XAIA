interface ProjectContext {
    projectName: string;
    techStack: string[];
    mainFiles: string[];
    commonCommands: string[];
    lastUpdated: string;
    sessionCount: number;
}
interface SessionSummary {
    id: string;
    timestamp: string;
    request: string;
    actions: string[];
    outcome: 'success' | 'partial' | 'failed';
}
interface KnowledgeEntry {
    id: string;
    problem: string;
    solution: string;
    tags: string[];
    createdAt: string;
}
interface ContextData {
    project: ProjectContext;
    sessions: SessionSummary[];
    knowledge: KnowledgeEntry[];
}
export declare class ContextManager {
    private contextDir;
    private contextFile;
    private data;
    private workingDir;
    private maxSessions;
    private maxKnowledge;
    constructor();
    /**
     * Set working directory
     */
    setWorkingDir(dir: string): void;
    /**
     * Load context from file
     */
    load(): Promise<ContextData>;
    /**
     * Save context to file
     */
    save(): Promise<void>;
    /**
     * Create default context
     */
    private createDefaultContext;
    /**
     * Detect project tech stack from files
     */
    detectTechStack(): Promise<string[]>;
    /**
     * Add a session summary
     */
    addSession(summary: Omit<SessionSummary, 'id' | 'timestamp'>): Promise<void>;
    /**
     * Add knowledge entry
     */
    addKnowledge(entry: Omit<KnowledgeEntry, 'id' | 'createdAt'>): Promise<void>;
    /**
     * Update project info
     */
    updateProject(updates: Partial<ProjectContext>): Promise<void>;
    /**
     * Get relevant context for a query
     */
    getRelevantContext(query: string): Promise<string>;
    /**
     * Check if query has relevant keywords in text
     */
    private hasRelevantKeywords;
    /**
     * Get project summary for AI context
     */
    getProjectSummary(): Promise<string>;
    /**
     * Add common command
     */
    addCommonCommand(command: string): Promise<void>;
    /**
     * Add main file
     */
    addMainFile(filePath: string): Promise<void>;
    /**
     * Initialize context with auto-detection
     */
    initialize(): Promise<void>;
}
export declare const contextManager: ContextManager;
export {};
//# sourceMappingURL=ContextManager.d.ts.map
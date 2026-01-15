// ============================================
// Context Manager - Project context persistence
// ============================================

import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger';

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

export class ContextManager {
  private contextDir: string;
  private contextFile: string;
  private data: ContextData | null = null;
  private workingDir: string;
  private maxSessions = 10;
  private maxKnowledge = 50;

  constructor() {
    this.workingDir = process.cwd();
    this.contextDir = path.join(this.workingDir, '.xaia');
    this.contextFile = path.join(this.contextDir, 'context.json');
  }

  /**
   * Set working directory
   */
  setWorkingDir(dir: string): void {
    this.workingDir = dir;
    this.contextDir = path.join(dir, '.xaia');
    this.contextFile = path.join(this.contextDir, 'context.json');
    this.data = null; // Reset cached data
  }

  /**
   * Load context from file
   */
  async load(): Promise<ContextData> {
    if (this.data) {
      return this.data;
    }

    try {
      if (fs.existsSync(this.contextFile)) {
        const content = fs.readFileSync(this.contextFile, 'utf-8');
        this.data = JSON.parse(content);
        logger.info('Project context loaded');
      } else {
        this.data = this.createDefaultContext();
        logger.info('Created new project context');
      }
    } catch (error) {
      logger.warn('Failed to load context, creating new:', error);
      this.data = this.createDefaultContext();
    }

    return this.data!;
  }

  /**
   * Save context to file
   */
  async save(): Promise<void> {
    if (!this.data) return;

    try {
      // Ensure directory exists
      if (!fs.existsSync(this.contextDir)) {
        fs.mkdirSync(this.contextDir, { recursive: true });
      }

      // Update timestamp
      this.data.project.lastUpdated = new Date().toISOString();

      fs.writeFileSync(this.contextFile, JSON.stringify(this.data, null, 2));
      logger.debug('Project context saved');
    } catch (error) {
      logger.error('Failed to save context:', error);
    }
  }

  /**
   * Create default context
   */
  private createDefaultContext(): ContextData {
    const projectName = path.basename(this.workingDir);
    
    return {
      project: {
        projectName,
        techStack: [],
        mainFiles: [],
        commonCommands: [],
        lastUpdated: new Date().toISOString(),
        sessionCount: 0,
      },
      sessions: [],
      knowledge: [],
    };
  }

  /**
   * Detect project tech stack from files
   */
  async detectTechStack(): Promise<string[]> {
    const techStack: string[] = [];
    
    const indicators: Record<string, string> = {
      'package.json': 'Node.js',
      'tsconfig.json': 'TypeScript',
      'requirements.txt': 'Python',
      'Cargo.toml': 'Rust',
      'go.mod': 'Go',
      'pom.xml': 'Java/Maven',
      'build.gradle': 'Java/Gradle',
      'Gemfile': 'Ruby',
      'composer.json': 'PHP',
      '.eslintrc': 'ESLint',
      '.prettierrc': 'Prettier',
      'jest.config': 'Jest',
      'vite.config': 'Vite',
      'webpack.config': 'Webpack',
      'next.config': 'Next.js',
      'nuxt.config': 'Nuxt.js',
      'angular.json': 'Angular',
      'vue.config': 'Vue.js',
    };

    try {
      const files = fs.readdirSync(this.workingDir);
      
      for (const file of files) {
        for (const [indicator, tech] of Object.entries(indicators)) {
          if (file.toLowerCase().includes(indicator.toLowerCase())) {
            if (!techStack.includes(tech)) {
              techStack.push(tech);
            }
          }
        }
      }

      // Check package.json for more details
      const pkgPath = path.join(this.workingDir, 'package.json');
      if (fs.existsSync(pkgPath)) {
        try {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
          const deps = { ...pkg.dependencies, ...pkg.devDependencies };
          
          if (deps.react) techStack.push('React');
          if (deps.vue) techStack.push('Vue');
          if (deps.express) techStack.push('Express');
          if (deps.fastify) techStack.push('Fastify');
          if (deps.koa) techStack.push('Koa');
          if (deps.electron) techStack.push('Electron');
          if (deps.blessed) techStack.push('Blessed (Terminal UI)');
        } catch {}
      }
    } catch (error) {
      logger.debug('Failed to detect tech stack:', error);
    }

    return [...new Set(techStack)];
  }

  /**
   * Add a session summary
   */
  async addSession(summary: Omit<SessionSummary, 'id' | 'timestamp'>): Promise<void> {
    await this.load();
    
    const session: SessionSummary = {
      id: `session_${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...summary,
    };

    this.data!.sessions.unshift(session);
    
    // Keep only recent sessions
    if (this.data!.sessions.length > this.maxSessions) {
      this.data!.sessions = this.data!.sessions.slice(0, this.maxSessions);
    }

    this.data!.project.sessionCount++;
    await this.save();
  }

  /**
   * Add knowledge entry
   */
  async addKnowledge(entry: Omit<KnowledgeEntry, 'id' | 'createdAt'>): Promise<void> {
    await this.load();

    const knowledge: KnowledgeEntry = {
      id: `knowledge_${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };

    this.data!.knowledge.unshift(knowledge);

    // Keep only recent knowledge
    if (this.data!.knowledge.length > this.maxKnowledge) {
      this.data!.knowledge = this.data!.knowledge.slice(0, this.maxKnowledge);
    }

    await this.save();
  }

  /**
   * Update project info
   */
  async updateProject(updates: Partial<ProjectContext>): Promise<void> {
    await this.load();
    this.data!.project = { ...this.data!.project, ...updates };
    await this.save();
  }

  /**
   * Get relevant context for a query
   */
  async getRelevantContext(query: string): Promise<string> {
    await this.load();
    
    const contextParts: string[] = [];
    const queryLower = query.toLowerCase();

    // Add project info
    const project = this.data!.project;
    if (project.techStack.length > 0) {
      contextParts.push(`Tech Stack: ${project.techStack.join(', ')}`);
    }

    // Search recent sessions for relevant info
    const relevantSessions = this.data!.sessions.filter(s => {
      const sessionText = `${s.request} ${s.actions.join(' ')}`.toLowerCase();
      return this.hasRelevantKeywords(queryLower, sessionText);
    }).slice(0, 3);

    if (relevantSessions.length > 0) {
      contextParts.push('\nRelevant previous sessions:');
      for (const session of relevantSessions) {
        contextParts.push(`- ${session.request.substring(0, 100)}`);
        if (session.actions.length > 0) {
          contextParts.push(`  Actions: ${session.actions.slice(0, 3).join(', ')}`);
        }
      }
    }

    // Search knowledge base
    const relevantKnowledge = this.data!.knowledge.filter(k => {
      const knowledgeText = `${k.problem} ${k.solution} ${k.tags.join(' ')}`.toLowerCase();
      return this.hasRelevantKeywords(queryLower, knowledgeText);
    }).slice(0, 2);

    if (relevantKnowledge.length > 0) {
      contextParts.push('\nRelevant solutions from knowledge base:');
      for (const k of relevantKnowledge) {
        contextParts.push(`- Problem: ${k.problem}`);
        contextParts.push(`  Solution: ${k.solution.substring(0, 150)}`);
      }
    }

    return contextParts.join('\n');
  }

  /**
   * Check if query has relevant keywords in text
   */
  private hasRelevantKeywords(query: string, text: string): boolean {
    // Extract keywords (words longer than 3 chars)
    const keywords = query.split(/\s+/).filter(w => w.length > 3);
    
    // Check if any keyword matches
    return keywords.some(keyword => text.includes(keyword));
  }

  /**
   * Get project summary for AI context
   */
  async getProjectSummary(): Promise<string> {
    await this.load();
    
    const project = this.data!.project;
    const lines: string[] = [];

    lines.push(`Project: ${project.projectName}`);
    
    if (project.techStack.length > 0) {
      lines.push(`Tech Stack: ${project.techStack.join(', ')}`);
    }
    
    if (project.mainFiles.length > 0) {
      lines.push(`Main Files: ${project.mainFiles.slice(0, 5).join(', ')}`);
    }
    
    if (project.commonCommands.length > 0) {
      lines.push(`Common Commands: ${project.commonCommands.slice(0, 3).join(', ')}`);
    }

    lines.push(`Sessions: ${project.sessionCount}`);

    return lines.join('\n');
  }

  /**
   * Add common command
   */
  async addCommonCommand(command: string): Promise<void> {
    await this.load();
    
    if (!this.data!.project.commonCommands.includes(command)) {
      this.data!.project.commonCommands.unshift(command);
      if (this.data!.project.commonCommands.length > 10) {
        this.data!.project.commonCommands = this.data!.project.commonCommands.slice(0, 10);
      }
      await this.save();
    }
  }

  /**
   * Add main file
   */
  async addMainFile(filePath: string): Promise<void> {
    await this.load();
    
    const relativePath = path.relative(this.workingDir, filePath);
    if (!this.data!.project.mainFiles.includes(relativePath)) {
      this.data!.project.mainFiles.unshift(relativePath);
      if (this.data!.project.mainFiles.length > 20) {
        this.data!.project.mainFiles = this.data!.project.mainFiles.slice(0, 20);
      }
      await this.save();
    }
  }

  /**
   * Initialize context with auto-detection
   */
  async initialize(): Promise<void> {
    await this.load();
    
    // Auto-detect tech stack if not set
    if (this.data!.project.techStack.length === 0) {
      const detected = await this.detectTechStack();
      if (detected.length > 0) {
        this.data!.project.techStack = detected;
        await this.save();
        logger.info(`Detected tech stack: ${detected.join(', ')}`);
      }
    }
  }
}

export const contextManager = new ContextManager();

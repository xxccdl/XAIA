// ============================================
// Configuration Manager
// ============================================

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { XAIAConfig, AIModelConfig, PluginConfig } from '../types';
import { getOSShell } from '../utils/helpers';

const CONFIG_DIR = path.join(os.homedir(), '.xaia');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: XAIAConfig = {
  aiModel: {
    name: 'deepseek',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    maxTokens: 4096,
    temperature: 0.7,
  },
  plugins: [],
  workingDirectory: process.cwd(),
  shell: getOSShell(),
  theme: 'dark',
};

export class ConfigManager {
  private config: XAIAConfig;
  private configPath: string;

  constructor() {
    this.configPath = CONFIG_FILE;
    this.config = DEFAULT_CONFIG;
  }

  async initialize(): Promise<void> {
    await this.ensureConfigDir();
    await this.load();
  }

  private async ensureConfigDir(): Promise<void> {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
  }

  async load(): Promise<XAIAConfig> {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        const loaded = JSON.parse(data);
        // Deep merge to ensure all required fields exist
        this.config = {
          aiModel: { ...DEFAULT_CONFIG.aiModel, ...(loaded.aiModel || {}) },
          plugins: Array.isArray(loaded.plugins) ? loaded.plugins : DEFAULT_CONFIG.plugins,
          workingDirectory: loaded.workingDirectory || DEFAULT_CONFIG.workingDirectory,
          shell: loaded.shell || DEFAULT_CONFIG.shell,
          theme: loaded.theme || DEFAULT_CONFIG.theme,
        };
      }
    } catch (error) {
      console.error('Failed to load config, using defaults:', error);
      this.config = { ...DEFAULT_CONFIG };
    }
    return this.config;
  }

  async save(): Promise<void> {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
    } catch (error) {
      console.error('Failed to save config:', error);
      throw error;
    }
  }

  get(): XAIAConfig {
    return this.config;
  }

  set(config: Partial<XAIAConfig>): void {
    this.config = { ...this.config, ...config };
  }

  setAIModel(modelConfig: AIModelConfig): void {
    this.config.aiModel = modelConfig;
  }

  getAIModel(): AIModelConfig {
    return this.config.aiModel;
  }

  addPlugin(plugin: PluginConfig): void {
    const existingIndex = this.config.plugins.findIndex(p => p.name === plugin.name);
    if (existingIndex >= 0) {
      this.config.plugins[existingIndex] = plugin;
    } else {
      this.config.plugins.push(plugin);
    }
  }

  removePlugin(pluginName: string): void {
    this.config.plugins = this.config.plugins.filter(p => p.name !== pluginName);
  }

  getPlugin(pluginName: string): PluginConfig | undefined {
    return this.config.plugins.find(p => p.name === pluginName);
  }

  getPlugins(): PluginConfig[] {
    return this.config.plugins;
  }

  isFirstRun(): boolean {
    return !fs.existsSync(this.configPath) || !this.config.aiModel.apiKey;
  }

  getConfigDir(): string {
    return CONFIG_DIR;
  }
}

export const configManager = new ConfigManager();

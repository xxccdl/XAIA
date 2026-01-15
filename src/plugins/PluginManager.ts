// ============================================
// Plugin Manager and Plugin Interface
// ============================================

import * as fs from 'fs';
import * as path from 'path';
import { Plugin, PluginConfig } from '../types';
import { logger } from '../utils/logger';
import { configManager } from '../config/ConfigManager';

export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private pluginsDir: string;

  constructor() {
    this.pluginsDir = path.join(configManager.getConfigDir(), 'plugins');
  }

  async initialize(): Promise<void> {
    await this.ensurePluginsDir();
    await this.loadEnabledPlugins();
  }

  private async ensurePluginsDir(): Promise<void> {
    if (!fs.existsSync(this.pluginsDir)) {
      fs.mkdirSync(this.pluginsDir, { recursive: true });
    }
  }

  async loadEnabledPlugins(): Promise<void> {
    const config = configManager.get();
    for (const pluginConfig of config.plugins) {
      if (pluginConfig.enabled) {
        try {
          await this.loadPlugin(pluginConfig);
        } catch (error) {
          logger.error(`Failed to load plugin ${pluginConfig.name}:`, error);
        }
      }
    }
  }

  async loadPlugin(config: PluginConfig): Promise<void> {
    const pluginPath = path.join(this.pluginsDir, config.name, 'index.js');
    
    if (fs.existsSync(pluginPath)) {
      // Load external plugin
      const pluginModule = require(pluginPath);
      const plugin: Plugin = new pluginModule.default();
      await plugin.initialize(config.config);
      this.plugins.set(config.name, plugin);
      logger.info(`Plugin loaded: ${config.name}`);
    } else {
      // Try built-in plugins
      const builtInPlugin = await this.loadBuiltInPlugin(config);
      if (builtInPlugin) {
        await builtInPlugin.initialize(config.config);
        this.plugins.set(config.name, builtInPlugin);
        logger.info(`Built-in plugin loaded: ${config.name}`);
      } else {
        logger.warn(`Plugin not found: ${config.name}`);
      }
    }
  }

  private async loadBuiltInPlugin(config: PluginConfig): Promise<Plugin | null> {
    switch (config.name) {
      case 'supabase':
        return new SupabasePlugin();
      default:
        return null;
    }
  }

  async createPlugin(name: string, config: Record<string, unknown>): Promise<void> {
    const pluginConfig: PluginConfig = {
      name,
      enabled: true,
      config,
    };

    configManager.addPlugin(pluginConfig);
    await configManager.save();
    await this.loadPlugin(pluginConfig);
    logger.success(`Plugin created: ${name}`);
  }

  async removePlugin(name: string): Promise<void> {
    const plugin = this.plugins.get(name);
    if (plugin) {
      await plugin.destroy();
      this.plugins.delete(name);
    }
    configManager.removePlugin(name);
    await configManager.save();
    logger.info(`Plugin removed: ${name}`);
  }

  getPlugin(name: string): Plugin | undefined {
    return this.plugins.get(name);
  }

  getAllPlugins(): Map<string, Plugin> {
    return new Map(this.plugins);
  }

  async executePlugin(name: string, action: string, params: Record<string, unknown>): Promise<unknown> {
    const plugin = this.plugins.get(name);
    if (!plugin) {
      throw new Error(`Plugin not found: ${name}`);
    }
    return plugin.execute(action, params);
  }

  async destroyAll(): Promise<void> {
    for (const [name, plugin] of this.plugins) {
      try {
        await plugin.destroy();
        logger.info(`Plugin destroyed: ${name}`);
      } catch (error) {
        logger.error(`Failed to destroy plugin ${name}:`, error);
      }
    }
    this.plugins.clear();
  }
}

// ============================================
// Built-in Supabase Plugin
// ============================================

export class SupabasePlugin implements Plugin {
  name = 'supabase';
  version = '1.0.0';
  description = 'Supabase database integration plugin';

  private apiKey = '';
  private jwt = '';
  private url = '';
  private initialized = false;

  async initialize(config: Record<string, unknown>): Promise<void> {
    this.apiKey = (config.apiKey as string) || '';
    this.jwt = (config.jwt as string) || '';
    this.url = (config.url as string) || '';
    this.initialized = true;
    logger.info('Supabase plugin initialized');
  }

  async execute(action: string, params: Record<string, unknown>): Promise<unknown> {
    if (!this.initialized) {
      throw new Error('Supabase plugin not initialized');
    }

    switch (action) {
      case 'query':
        return this.query(params.table as string, params.query as Record<string, unknown>);
      case 'insert':
        return this.insert(params.table as string, params.data as Record<string, unknown>);
      case 'update':
        return this.update(params.table as string, params.id as string, params.data as Record<string, unknown>);
      case 'delete':
        return this.delete(params.table as string, params.id as string);
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }

  private async query(table: string, query: Record<string, unknown>): Promise<unknown> {
    // Placeholder - in real implementation, use Supabase client
    logger.info(`Supabase query: ${table}`, query);
    return { success: true, data: [] };
  }

  private async insert(table: string, data: Record<string, unknown>): Promise<unknown> {
    logger.info(`Supabase insert: ${table}`, data);
    return { success: true };
  }

  private async update(table: string, id: string, data: Record<string, unknown>): Promise<unknown> {
    logger.info(`Supabase update: ${table}/${id}`, data);
    return { success: true };
  }

  private async delete(table: string, id: string): Promise<unknown> {
    logger.info(`Supabase delete: ${table}/${id}`);
    return { success: true };
  }

  async destroy(): Promise<void> {
    this.initialized = false;
    logger.info('Supabase plugin destroyed');
  }
}

export const pluginManager = new PluginManager();

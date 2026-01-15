"use strict";
// ============================================
// Plugin Manager and Plugin Interface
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
exports.pluginManager = exports.SupabasePlugin = exports.PluginManager = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const logger_1 = require("../utils/logger");
const ConfigManager_1 = require("../config/ConfigManager");
class PluginManager {
    plugins = new Map();
    pluginsDir;
    constructor() {
        this.pluginsDir = path.join(ConfigManager_1.configManager.getConfigDir(), 'plugins');
    }
    async initialize() {
        await this.ensurePluginsDir();
        await this.loadEnabledPlugins();
    }
    async ensurePluginsDir() {
        if (!fs.existsSync(this.pluginsDir)) {
            fs.mkdirSync(this.pluginsDir, { recursive: true });
        }
    }
    async loadEnabledPlugins() {
        const config = ConfigManager_1.configManager.get();
        for (const pluginConfig of config.plugins) {
            if (pluginConfig.enabled) {
                try {
                    await this.loadPlugin(pluginConfig);
                }
                catch (error) {
                    logger_1.logger.error(`Failed to load plugin ${pluginConfig.name}:`, error);
                }
            }
        }
    }
    async loadPlugin(config) {
        const pluginPath = path.join(this.pluginsDir, config.name, 'index.js');
        if (fs.existsSync(pluginPath)) {
            // Load external plugin
            const pluginModule = require(pluginPath);
            const plugin = new pluginModule.default();
            await plugin.initialize(config.config);
            this.plugins.set(config.name, plugin);
            logger_1.logger.info(`Plugin loaded: ${config.name}`);
        }
        else {
            // Try built-in plugins
            const builtInPlugin = await this.loadBuiltInPlugin(config);
            if (builtInPlugin) {
                await builtInPlugin.initialize(config.config);
                this.plugins.set(config.name, builtInPlugin);
                logger_1.logger.info(`Built-in plugin loaded: ${config.name}`);
            }
            else {
                logger_1.logger.warn(`Plugin not found: ${config.name}`);
            }
        }
    }
    async loadBuiltInPlugin(config) {
        switch (config.name) {
            case 'supabase':
                return new SupabasePlugin();
            default:
                return null;
        }
    }
    async createPlugin(name, config) {
        const pluginConfig = {
            name,
            enabled: true,
            config,
        };
        ConfigManager_1.configManager.addPlugin(pluginConfig);
        await ConfigManager_1.configManager.save();
        await this.loadPlugin(pluginConfig);
        logger_1.logger.success(`Plugin created: ${name}`);
    }
    async removePlugin(name) {
        const plugin = this.plugins.get(name);
        if (plugin) {
            await plugin.destroy();
            this.plugins.delete(name);
        }
        ConfigManager_1.configManager.removePlugin(name);
        await ConfigManager_1.configManager.save();
        logger_1.logger.info(`Plugin removed: ${name}`);
    }
    getPlugin(name) {
        return this.plugins.get(name);
    }
    getAllPlugins() {
        return new Map(this.plugins);
    }
    async executePlugin(name, action, params) {
        const plugin = this.plugins.get(name);
        if (!plugin) {
            throw new Error(`Plugin not found: ${name}`);
        }
        return plugin.execute(action, params);
    }
    async destroyAll() {
        for (const [name, plugin] of this.plugins) {
            try {
                await plugin.destroy();
                logger_1.logger.info(`Plugin destroyed: ${name}`);
            }
            catch (error) {
                logger_1.logger.error(`Failed to destroy plugin ${name}:`, error);
            }
        }
        this.plugins.clear();
    }
}
exports.PluginManager = PluginManager;
// ============================================
// Built-in Supabase Plugin
// ============================================
class SupabasePlugin {
    name = 'supabase';
    version = '1.0.0';
    description = 'Supabase database integration plugin';
    apiKey = '';
    jwt = '';
    url = '';
    initialized = false;
    async initialize(config) {
        this.apiKey = config.apiKey || '';
        this.jwt = config.jwt || '';
        this.url = config.url || '';
        this.initialized = true;
        logger_1.logger.info('Supabase plugin initialized');
    }
    async execute(action, params) {
        if (!this.initialized) {
            throw new Error('Supabase plugin not initialized');
        }
        switch (action) {
            case 'query':
                return this.query(params.table, params.query);
            case 'insert':
                return this.insert(params.table, params.data);
            case 'update':
                return this.update(params.table, params.id, params.data);
            case 'delete':
                return this.delete(params.table, params.id);
            default:
                throw new Error(`Unknown action: ${action}`);
        }
    }
    async query(table, query) {
        // Placeholder - in real implementation, use Supabase client
        logger_1.logger.info(`Supabase query: ${table}`, query);
        return { success: true, data: [] };
    }
    async insert(table, data) {
        logger_1.logger.info(`Supabase insert: ${table}`, data);
        return { success: true };
    }
    async update(table, id, data) {
        logger_1.logger.info(`Supabase update: ${table}/${id}`, data);
        return { success: true };
    }
    async delete(table, id) {
        logger_1.logger.info(`Supabase delete: ${table}/${id}`);
        return { success: true };
    }
    async destroy() {
        this.initialized = false;
        logger_1.logger.info('Supabase plugin destroyed');
    }
}
exports.SupabasePlugin = SupabasePlugin;
exports.pluginManager = new PluginManager();
//# sourceMappingURL=PluginManager.js.map
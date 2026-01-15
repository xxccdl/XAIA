"use strict";
// ============================================
// Configuration Manager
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
exports.configManager = exports.ConfigManager = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const helpers_1 = require("../utils/helpers");
const CONFIG_DIR = path.join(os.homedir(), '.xaia');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const DEFAULT_CONFIG = {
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
    shell: (0, helpers_1.getOSShell)(),
    theme: 'dark',
};
class ConfigManager {
    config;
    configPath;
    constructor() {
        this.configPath = CONFIG_FILE;
        this.config = DEFAULT_CONFIG;
    }
    async initialize() {
        await this.ensureConfigDir();
        await this.load();
    }
    async ensureConfigDir() {
        if (!fs.existsSync(CONFIG_DIR)) {
            fs.mkdirSync(CONFIG_DIR, { recursive: true });
        }
    }
    async load() {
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
        }
        catch (error) {
            console.error('Failed to load config, using defaults:', error);
            this.config = { ...DEFAULT_CONFIG };
        }
        return this.config;
    }
    async save() {
        try {
            fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
        }
        catch (error) {
            console.error('Failed to save config:', error);
            throw error;
        }
    }
    get() {
        return this.config;
    }
    set(config) {
        this.config = { ...this.config, ...config };
    }
    setAIModel(modelConfig) {
        this.config.aiModel = modelConfig;
    }
    getAIModel() {
        return this.config.aiModel;
    }
    addPlugin(plugin) {
        const existingIndex = this.config.plugins.findIndex(p => p.name === plugin.name);
        if (existingIndex >= 0) {
            this.config.plugins[existingIndex] = plugin;
        }
        else {
            this.config.plugins.push(plugin);
        }
    }
    removePlugin(pluginName) {
        this.config.plugins = this.config.plugins.filter(p => p.name !== pluginName);
    }
    getPlugin(pluginName) {
        return this.config.plugins.find(p => p.name === pluginName);
    }
    getPlugins() {
        return this.config.plugins;
    }
    isFirstRun() {
        return !fs.existsSync(this.configPath) || !this.config.aiModel.apiKey;
    }
    getConfigDir() {
        return CONFIG_DIR;
    }
}
exports.ConfigManager = ConfigManager;
exports.configManager = new ConfigManager();
//# sourceMappingURL=ConfigManager.js.map
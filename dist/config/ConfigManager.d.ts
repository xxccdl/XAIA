import { XAIAConfig, AIModelConfig, PluginConfig } from '../types';
export declare class ConfigManager {
    private config;
    private configPath;
    constructor();
    initialize(): Promise<void>;
    private ensureConfigDir;
    load(): Promise<XAIAConfig>;
    save(): Promise<void>;
    get(): XAIAConfig;
    set(config: Partial<XAIAConfig>): void;
    setAIModel(modelConfig: AIModelConfig): void;
    getAIModel(): AIModelConfig;
    addPlugin(plugin: PluginConfig): void;
    removePlugin(pluginName: string): void;
    getPlugin(pluginName: string): PluginConfig | undefined;
    getPlugins(): PluginConfig[];
    isFirstRun(): boolean;
    getConfigDir(): string;
}
export declare const configManager: ConfigManager;
//# sourceMappingURL=ConfigManager.d.ts.map
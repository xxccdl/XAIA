import { Plugin, PluginConfig } from '../types';
export declare class PluginManager {
    private plugins;
    private pluginsDir;
    constructor();
    initialize(): Promise<void>;
    private ensurePluginsDir;
    loadEnabledPlugins(): Promise<void>;
    loadPlugin(config: PluginConfig): Promise<void>;
    private loadBuiltInPlugin;
    createPlugin(name: string, config: Record<string, unknown>): Promise<void>;
    removePlugin(name: string): Promise<void>;
    getPlugin(name: string): Plugin | undefined;
    getAllPlugins(): Map<string, Plugin>;
    executePlugin(name: string, action: string, params: Record<string, unknown>): Promise<unknown>;
    destroyAll(): Promise<void>;
}
export declare class SupabasePlugin implements Plugin {
    name: string;
    version: string;
    description: string;
    private apiKey;
    private jwt;
    private url;
    private initialized;
    initialize(config: Record<string, unknown>): Promise<void>;
    execute(action: string, params: Record<string, unknown>): Promise<unknown>;
    private query;
    private insert;
    private update;
    private delete;
    destroy(): Promise<void>;
}
export declare const pluginManager: PluginManager;
//# sourceMappingURL=PluginManager.d.ts.map
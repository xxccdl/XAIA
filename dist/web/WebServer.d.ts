import { EventEmitter } from 'events';
export declare class WebServer extends EventEmitter {
    private server;
    private clients;
    private aiAgent;
    private port;
    private trustMode;
    start(port?: number): Promise<void>;
    private handleRequest;
    private handleAPI;
    private handleUpgrade;
    private handleWSData;
    private handleWSChat;
    /**
     * Strip system tags from AI output for display
     * @param content Content to clean
     * @param force Force cleaning even if tag might be incomplete
     */
    private stripSystemTags;
    private processMessage;
    private executeAction;
    private getModuleType;
    private sendToClient;
    private decodeWSFrame;
    private encodeWSFrame;
    private getIndexHTML;
    stop(): void;
}
export declare const webServer: WebServer;
//# sourceMappingURL=WebServer.d.ts.map
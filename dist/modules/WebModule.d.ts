import { WebSearchResult, WebPageContent } from '../types';
export declare class WebModule {
    private browserLaunched;
    initialize(): Promise<void>;
    searchWeb(query: string): Promise<WebSearchResult[]>;
    fetchPage(url: string): Promise<WebPageContent>;
    private extractTitle;
    private extractTextContent;
    private extractLinks;
    fetchWithPlaywright(url: string): Promise<WebPageContent>;
    destroy(): Promise<void>;
}
export declare const webModule: WebModule;
//# sourceMappingURL=WebModule.d.ts.map
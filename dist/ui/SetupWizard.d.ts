import { EventEmitter } from 'events';
import { AIModelConfig } from '../types';
export declare class SetupWizard extends EventEmitter {
    private screen;
    private currentStep;
    private config;
    run(): Promise<AIModelConfig>;
    private showModelSelection;
    private showAPIKeyInput;
}
export declare const setupWizard: SetupWizard;
//# sourceMappingURL=SetupWizard.d.ts.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeepSeekAgentManager = void 0;
const DeepSeekSecurityAgent_1 = require("../agents/DeepSeekSecurityAgent");
class DeepSeekAgentManager {
    context;
    securityAgent;
    constructor(context) {
        this.context = context;
        this.securityAgent = new DeepSeekSecurityAgent_1.DeepSeekSecurityAgent();
    }
    async analyzeFile(filePath, content) {
        try {
            const result = await this.securityAgent.analyze(filePath, content);
            return {
                'DeepSeek Security': result,
            };
        }
        catch (error) {
            console.error('DeepSeek analysis failed:', error);
            return {
                'DeepSeek Security': {
                    agent: 'DeepSeek Security',
                    issues: [
                        {
                            id: 'deepseek-error',
                            type: 'error',
                            message: `${this.context.asAbsolutePath} Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                            confidence: 1.0,
                            tags: ['error', 'analysis-failed'],
                        },
                    ],
                    summary: 'Analysis failed',
                    metrics: { error: true },
                    insights: ['Analysis failed due to error'],
                    timeSpent: 0,
                },
            };
        }
    }
    async analyzeProject(filesWithContent) {
        const results = new Map();
        for (const file of filesWithContent) {
            try {
                const fileResult = await this.analyzeFile(file.path, file.content);
                results.set(file.path, fileResult);
            }
            catch (error) {
                console.error(`Failed to analyze ${file.path}:`, error);
            }
        }
        return results;
    }
    clearCache() {
        // Clear any cached data if needed
    }
}
exports.DeepSeekAgentManager = DeepSeekAgentManager;
//# sourceMappingURL=DeepSeekAgentManager.js.map
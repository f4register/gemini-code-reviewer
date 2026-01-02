"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeepSeekBaseAgent = void 0;
// src/agents/DeepSeekBaseAgent.ts
const DeepSeekService_1 = require("../services/DeepSeekService");
class DeepSeekBaseAgent {
    name;
    description;
    capabilities;
    deepSeek;
    config;
    constructor(name, description, capabilities) {
        this.name = name;
        this.description = description;
        this.capabilities = capabilities;
        this.deepSeek = DeepSeekService_1.DeepSeekService.getInstance();
        this.config = this.loadConfig();
    }
    loadConfig() {
        // Load configuration for DeepSeek
        return {
            model: 'deepseek-ai/deepseek-v3.2-maas',
            maxTokens: 8192,
            temperature: 0.6,
            topP: 0.95,
        };
    }
    async callDeepSeek(prompt, systemInstruction) {
        try {
            console.log(`Calling DeepSeek API with prompt length: ${prompt.length}`);
            // Check if DeepSeek service is initialized
            if (!this.deepSeek.getProjectId()) {
                console.warn('DeepSeekService not initialized, returning stub response');
                return this.getStubResponse(prompt, systemInstruction);
            }
            const response = await this.deepSeek.generateContent(prompt, systemInstruction, {
                model: this.config.model,
                maxTokens: this.config.maxTokens,
                temperature: this.config.temperature,
                topP: this.config.topP,
                stream: false,
            });
            return this.processDeepSeekResponse(response);
        }
        catch (error) {
            console.error('DeepSeek API call failed:', error);
            return this.getFallbackResponse(prompt, systemInstruction, error);
        }
    }
    async callDeepSeekStream(prompt, systemInstruction, onChunk) {
        try {
            await this.deepSeek.generateContentStream(prompt, systemInstruction, {
                model: this.config.model,
                maxTokens: this.config.maxTokens,
                temperature: this.config.temperature,
                topP: this.config.topP,
            }, onChunk);
        }
        catch (error) {
            // Fix: Add type annotation
            console.error('DeepSeek stream call failed:', error);
            onChunk('Stream failed: ' + error.message, true);
        }
    }
    processDeepSeekResponse(response) {
        if (!response || !response.choices || response.choices.length === 0) {
            return { issues: [], summary: 'No response from DeepSeek', metrics: {} };
        }
        const content = response.choices[0].message.content;
        try {
            // Try to parse as JSON
            const parsed = JSON.parse(content);
            return this.validateResponse(parsed);
        }
        catch {
            // If not JSON, treat as plain text
            return {
                issues: [],
                summary: content,
                metrics: {
                    promptTokens: response.usage?.prompt_tokens || 0,
                    completionTokens: response.usage?.completion_tokens || 0,
                    totalTokens: response.usage?.total_tokens || 0,
                    model: response.model,
                },
            };
        }
    }
    validateResponse(response) {
        const validated = {
            issues: [],
            summary: '',
            metrics: {},
        };
        if (Array.isArray(response.issues)) {
            validated.issues = response.issues;
        }
        if (typeof response.summary === 'string') {
            validated.summary = response.summary;
        }
        if (response.metrics && typeof response.metrics === 'object') {
            validated.metrics = response.metrics;
        }
        return validated;
    }
    getStubResponse(prompt, systemInstruction) {
        // Use the parameters instead of ignoring them
        const promptPreview = prompt.substring(0, 50);
        const instructionPreview = systemInstruction.substring(0, 50);
        return {
            issues: [
                {
                    id: `stub-${Date.now()}`,
                    type: 'info',
                    message: `DeepSeek API not configured. Prompt: "${promptPreview}..."`,
                    confidence: 0.5,
                    tags: ['stub', 'api-not-configured', this.name.toLowerCase()],
                },
            ],
            summary: `DeepSeek API requires Google Cloud configuration. System instruction: "${instructionPreview}..."`,
            metrics: {
                aiAvailable: false,
                timestamp: Date.now(),
                model: 'stub',
                note: 'Configure Google Cloud project for DeepSeek AI',
            },
        };
    }
    getFallbackResponse(prompt, systemInstruction, error) {
        // Use all parameters
        const errorMessage = error?.message || 'Unknown API error';
        const promptLines = prompt.split('\n').length;
        const instructionLines = systemInstruction.split('\n').length;
        return {
            issues: [
                {
                    id: `api-error-${Date.now()}`,
                    type: 'warning',
                    message: `DeepSeek API call failed: ${errorMessage}. Prompt had ${promptLines} lines, instruction had ${instructionLines} lines.`,
                    confidence: 0.8,
                    tags: ['api-error', 'fallback', this.name.toLowerCase()],
                },
            ],
            summary: `Fallback analysis due to API error: ${errorMessage}`,
            metrics: {
                apiError: true,
                errorMessage: errorMessage,
                timestamp: Date.now(),
                fallbackUsed: true,
                promptLines,
                instructionLines,
            },
        };
    }
}
exports.DeepSeekBaseAgent = DeepSeekBaseAgent;
//# sourceMappingURL=DeepSeekBaseAgent.js.map
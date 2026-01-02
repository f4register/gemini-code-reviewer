"use strict";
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
exports.GeminiService = void 0;
// src/services/GeminiService.ts
const vscode = __importStar(require("vscode"));
const generative_ai_1 = require("@google/generative-ai");
const AuthService_1 = require("./AuthService");
class GeminiService {
    static instance;
    genAI = null;
    model = null;
    authService;
    isInitialized = false;
    requestQueue = [];
    isProcessingQueue = false;
    rateLimitDelay = 1000; // 1 second between requests
    concurrencyLimit = 3;
    activeRequests = 0;
    constructor(context) {
        this.authService = AuthService_1.AuthService.getInstance(context);
    }
    static getInstance(context) {
        if (!GeminiService.instance && context) {
            GeminiService.instance = new GeminiService(context);
        }
        return GeminiService.instance;
    }
    async initialize() {
        if (this.isInitialized) {
            return true;
        }
        try {
            // Get API key from auth service
            const apiKey = await this.authService.getAccessToken();
            if (!apiKey) {
                vscode.window.showErrorMessage('Gemini API key not configured. Please set your API key in settings.');
                return false;
            }
            // Initialize the Google Generative AI client
            this.genAI = new generative_ai_1.GoogleGenerativeAI(apiKey);
            // Get model configuration
            const modelName = this.authService.getModelName();
            const modelConfig = this.authService.getModelConfig();
            // Initialize the model
            this.model = this.genAI.getGenerativeModel({
                model: modelName,
                generationConfig: {
                    temperature: modelConfig.temperature,
                    topP: 0.95,
                    topK: 40,
                    maxOutputTokens: modelConfig.maxOutputTokens,
                },
                safetySettings: [
                    {
                        category: generative_ai_1.HarmCategory.HARM_CATEGORY_HARASSMENT,
                        threshold: generative_ai_1.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                    },
                    {
                        category: generative_ai_1.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                        threshold: generative_ai_1.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                    },
                    {
                        category: generative_ai_1.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                        threshold: generative_ai_1.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                    },
                    {
                        category: generative_ai_1.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                        threshold: generative_ai_1.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                    },
                ],
                systemInstruction: 'You are an expert code reviewer assistant. Provide helpful, accurate, and constructive feedback on code quality, security, performance, and best practices.',
            });
            this.isInitialized = true;
            vscode.window.setStatusBarMessage('Gemini service initialized', 3000);
            return true;
        }
        catch (error) {
            vscode.window.showErrorMessage(`Failed to initialize Gemini service: ${error.message}`);
            console.error('Gemini service initialization error:', error);
            return false;
        }
    }
    async generateContent(request) {
        if (!this.isInitialized || !this.model) {
            throw new Error('Gemini service not initialized. Call initialize() first.');
        }
        return new Promise((resolve, reject) => {
            this.requestQueue.push({ request, resolve, reject });
            this.processQueue();
        });
    }
    async processQueue() {
        if (this.isProcessingQueue ||
            this.requestQueue.length === 0 ||
            this.activeRequests >= this.concurrencyLimit) {
            return;
        }
        this.isProcessingQueue = true;
        while (this.requestQueue.length > 0 && this.activeRequests < this.concurrencyLimit) {
            const { request, resolve, reject } = this.requestQueue.shift();
            this.activeRequests++;
            try {
                const response = await this.executeRequest(request);
                resolve(response);
            }
            catch (error) {
                reject(error);
            }
            finally {
                this.activeRequests--;
                // Rate limiting delay
                await new Promise(r => setTimeout(r, this.rateLimitDelay));
            }
        }
        this.isProcessingQueue = false;
        // Check if we need to process more
        if (this.requestQueue.length > 0 && this.activeRequests < this.concurrencyLimit) {
            setTimeout(() => this.processQueue(), 0);
        }
    }
    async executeRequest(request) {
        if (!this.model) {
            throw new Error('Model not initialized');
        }
        try {
            const startTime = Date.now();
            // Prepare the chat session
            const chat = this.model.startChat({
                history: request.context?.history || [],
                generationConfig: {
                    maxOutputTokens: request.maxTokens || 2048,
                    temperature: request.temperature || 0.2,
                },
            });
            // Send the message
            const result = await chat.sendMessage(request.prompt);
            const response = await result.response;
            const endTime = Date.now();
            const duration = endTime - startTime;
            // Extract usage information
            const usage = response.usageMetadata || {
                promptTokenCount: 0,
                candidatesTokenCount: 0,
                totalTokenCount: 0,
            };
            // Extract safety ratings
            const safetyRatings = response.candidates?.[0]?.safetyRatings || [];
            // Log the request for debugging
            if (this.getConfig('verboseLogging')) {
                console.log('Gemini API Request:', {
                    duration,
                    promptLength: request.prompt.length,
                    responseLength: response.text().length,
                    usage,
                });
            }
            return {
                text: response.text(),
                usage: {
                    promptTokens: usage.promptTokenCount || 0,
                    candidatesTokens: usage.candidatesTokenCount || 0,
                    totalTokens: usage.totalTokenCount || 0,
                },
                safetyRatings: safetyRatings.map((rating) => ({
                    category: rating.category || 'unknown',
                    probability: rating.probability || 'UNKNOWN',
                })),
            };
        }
        catch (error) {
            console.error('Gemini API error:', error);
            // Handle specific error cases
            if (error.message?.includes('API key')) {
                throw new Error('Invalid API key. Please check your Gemini API key in settings.');
            }
            else if (error.message?.includes('quota')) {
                throw new Error('API quota exceeded. Please check your Google Cloud quota.');
            }
            else if (error.message?.includes('safety')) {
                throw new Error('Content blocked by safety filters. Try rephrasing your request.');
            }
            else if (error.message?.includes('model')) {
                throw new Error('Model not available. Please check your model configuration.');
            }
            throw new Error(`Gemini API request failed: ${error.message}`);
        }
    }
    async analyzeCode(request) {
        const prompt = this.buildAnalysisPrompt(request);
        const geminiRequest = {
            prompt,
            systemInstruction: this.getSystemInstructionForAgent(request.agentName),
            context: request.context,
            maxTokens: this.getConfig('maxTokens') || 2048,
            temperature: this.getConfig('temperature') || 0.2,
        };
        const response = await this.generateContent(geminiRequest);
        return response.text;
    }
    buildAnalysisPrompt(request) {
        const { filePath, content, language, context, agentName } = request;
        let prompt = `As a ${agentName} expert, analyze the following code:\n\n`;
        prompt += `File: ${filePath}\n`;
        prompt += `Language: ${language}\n\n`;
        if (context) {
            prompt += `Context: ${JSON.stringify(context, null, 2)}\n\n`;
        }
        prompt += `Code:\n\`\`\`${language}\n${content}\n\`\`\`\n\n`;
        switch (agentName.toLowerCase()) {
            case 'codequality':
                prompt += 'Please analyze this code for quality issues, including:\n';
                prompt += '- Code smells and anti-patterns\n';
                prompt += '- SOLID principles violations\n';
                prompt += '- Maintainability issues\n';
                prompt += '- Readability concerns\n';
                prompt += '- Best practices violations\n';
                break;
            case 'security':
                prompt += 'Please analyze this code for security issues, including:\n';
                prompt += '- OWASP Top 10 vulnerabilities\n';
                prompt += '- Injection attacks\n';
                prompt += '- Authentication/authorization issues\n';
                prompt += '- Data protection problems\n';
                prompt += '- Cryptographic weaknesses\n';
                break;
            case 'performance':
                prompt += 'Please analyze this code for performance issues, including:\n';
                prompt += '- Algorithm complexity\n';
                prompt += '- Memory usage patterns\n';
                prompt += '- I/O bottlenecks\n';
                prompt += '- Concurrency problems\n';
                prompt += '- Resource leaks\n';
                break;
            case 'documentation':
                prompt += 'Please analyze this code for documentation issues, including:\n';
                prompt += '- Missing documentation\n';
                prompt += '- Poor comment quality\n';
                prompt += '- API documentation gaps\n';
                prompt += '- Readability improvements\n';
                prompt += '- Documentation consistency\n';
                break;
            case 'architecture':
                prompt += 'Please analyze this code for architectural issues, including:\n';
                prompt += '- Design pattern misuse\n';
                prompt += '- Coupling and cohesion problems\n';
                prompt += '- Scalability concerns\n';
                prompt += '- Modularity issues\n';
                prompt += '- Architectural anti-patterns\n';
                break;
            default:
                prompt += 'Please provide a comprehensive code review covering:\n';
                prompt += '- Code quality\n';
                prompt += '- Security\n';
                prompt += '- Performance\n';
                prompt += '- Documentation\n';
                prompt += '- Architecture\n';
        }
        prompt +=
            '\nProvide specific, actionable recommendations. Format your response as a JSON object with issues, summary, and metrics.';
        return prompt;
    }
    getSystemInstructionForAgent(agentName) {
        const baseInstruction = 'You are an expert code reviewer. Provide specific, actionable feedback.';
        const agentInstructions = {
            CodeQuality: 'Focus on maintainability, readability, and best practices. Identify code smells and refactoring opportunities.',
            Security: 'Focus on security vulnerabilities, data protection, and compliance. Identify OWASP Top 10 issues.',
            Performance: 'Focus on efficiency, resource usage, and scalability. Identify bottlenecks and optimization opportunities.',
            Documentation: 'Focus on documentation quality, clarity, and completeness. Identify gaps and improvement areas.',
            Architecture: 'Focus on design patterns, coupling, cohesion, and scalability. Identify architectural anti-patterns.',
        };
        return `${baseInstruction} ${agentInstructions[agentName] || 'Provide comprehensive code review.'}`;
    }
    async testConnection() {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }
            const testRequest = {
                prompt: 'Hello, please respond with "OK" if you can read this.',
                maxTokens: 10,
                temperature: 0.1,
            };
            const response = await this.generateContent(testRequest);
            return response.text.trim().toLowerCase().includes('ok');
        }
        catch (error) {
            console.error('Connection test failed:', error);
            return false;
        }
    }
    async getModelInfo() {
        if (!this.model) {
            throw new Error('Model not initialized');
        }
        try {
            // Note: The GenerativeModel might not have a direct method to get model info
            // This is a workaround to get some basic info
            return {
                modelName: this.authService.getModelName(),
                temperature: this.authService.getModelConfig().temperature,
                maxTokens: this.authService.getModelConfig().maxOutputTokens,
            };
        }
        catch (error) {
            console.error('Failed to get model info:', error);
            return null;
        }
    }
    clearQueue() {
        this.requestQueue = [];
        this.activeRequests = 0;
        this.isProcessingQueue = false;
    }
    setRateLimit(delayMs) {
        this.rateLimitDelay = delayMs;
    }
    setConcurrencyLimit(limit) {
        this.concurrencyLimit = Math.max(1, Math.min(limit, 10)); // Limit between 1 and 10
    }
    getQueueStatus() {
        return {
            queueLength: this.requestQueue.length,
            activeRequests: this.activeRequests,
        };
    }
    getConfig(key) {
        const config = vscode.workspace.getConfiguration('geminiReviewer');
        return config.get(key, null);
    }
    // Helper method to parse JSON responses from Gemini
    parseJsonResponse(text) {
        try {
            // Try to extract JSON from markdown code blocks
            const jsonMatch = text.match(/```(?:json)?\n([\s\S]*?)\n```/) || text.match(/({[\s\S]*})/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[1]);
            }
            // Try to parse the entire text as JSON
            return JSON.parse(text);
        }
        catch (error) {
            console.error('Failed to parse JSON response:', error);
            console.log('Response text:', text);
            // Fallback: return a default object
            return {
                issues: [],
                summary: 'Failed to parse AI response',
                metrics: {},
            };
        }
    }
}
exports.GeminiService = GeminiService;
//# sourceMappingURL=GeminiService.js.map
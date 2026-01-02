"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeepSeekService = void 0;
// src/services/DeepSeekService.ts
const google_auth_library_1 = require("google-auth-library");
const axios_1 = __importDefault(require("axios"));
class DeepSeekService {
    static instance;
    auth;
    axiosInstance;
    endpoint = 'aiplatform.googleapis.com';
    region = 'global';
    projectId = null;
    accessToken = null;
    tokenExpiry = null;
    constructor() {
        this.auth = new google_auth_library_1.GoogleAuth({
            scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        });
        this.axiosInstance = axios_1.default.create({
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
        });
    }
    static getInstance() {
        if (!DeepSeekService.instance) {
            DeepSeekService.instance = new DeepSeekService();
        }
        return DeepSeekService.instance;
    }
    async initialize(projectId, region = 'global') {
        this.projectId = projectId;
        this.region = region;
        await this.refreshToken();
    }
    async refreshToken() {
        try {
            const client = await this.auth.getClient();
            const tokenResponse = await client.getAccessToken();
            // Ensure token is not undefined
            if (!tokenResponse.token) {
                throw new Error('No access token returned from Google Auth');
            }
            this.accessToken = tokenResponse.token;
            this.tokenExpiry = Date.now() + 3500000; // Tokens typically expire in 1 hour (3500 seconds)
        }
        catch (error) {
            console.error('Failed to refresh access token:', error);
            // Type-safe error handling
            if (error instanceof Error) {
                throw new Error(`Authentication failed: ${error.message}`);
            }
            else {
                throw new Error('Authentication failed: Unknown error');
            }
        }
    }
    async ensureValidToken() {
        // Refresh token if it's expired or about to expire (within 5 minutes)
        const expiryBuffer = 5 * 60 * 1000; // 5 minutes in milliseconds
        if (!this.accessToken || !this.tokenExpiry || Date.now() >= this.tokenExpiry - expiryBuffer) {
            await this.refreshToken();
        }
    }
    async generateContent(prompt, systemInstruction = '', options = {}) {
        if (!this.projectId) {
            throw new Error('DeepSeekService not initialized. Call initialize() first.');
        }
        await this.ensureValidToken();
        const { model = 'deepseek-ai/deepseek-v3.2-maas', maxTokens = 8192, temperature = 0.6, topP = 0.95, stream = false, } = options;
        const messages = [];
        if (systemInstruction) {
            messages.push({
                role: 'system',
                content: [{ type: 'text', text: systemInstruction }],
            });
        }
        messages.push({
            role: 'user',
            content: [{ type: 'text', text: prompt }],
        });
        const requestBody = {
            model,
            stream,
            max_tokens: maxTokens,
            temperature,
            top_p: topP,
            messages,
        };
        const url = `https://${this.endpoint}/v1beta1/projects/${this.projectId}/locations/${this.region}/endpoints/openapi/chat/completions`;
        try {
            const response = await this.axiosInstance.post(url, requestBody, {
                headers: {
                    Authorization: `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json',
                },
            });
            return response.data;
        }
        catch (error) {
            if (axios_1.default.isAxiosError(error)) {
                console.error('DeepSeek API error:', error.response?.data || error.message);
                // Extract error message safely
                const errorMessage = error.response?.data?.error?.message || error.response?.data?.error || error.message;
                throw new Error(`DeepSeek API error: ${errorMessage}`);
            }
            // Handle non-Axios errors
            if (error instanceof Error) {
                throw new Error(`DeepSeek service error: ${error.message}`);
            }
            throw new Error('DeepSeek service error: Unknown error');
        }
    }
    async generateContentStream(prompt, systemInstruction = '', options = {}, onChunk) {
        if (!this.projectId) {
            throw new Error('DeepSeekService not initialized. Call initialize() first.');
        }
        await this.ensureValidToken();
        const { model = 'deepseek-ai/deepseek-v3.2-maas', maxTokens = 8192, temperature = 0.6, topP = 0.95, } = options;
        const messages = [];
        if (systemInstruction) {
            messages.push({
                role: 'system',
                content: [{ type: 'text', text: systemInstruction }],
            });
        }
        messages.push({
            role: 'user',
            content: [{ type: 'text', text: prompt }],
        });
        const requestBody = {
            model,
            stream: true,
            max_tokens: maxTokens,
            temperature,
            top_p: topP,
            messages,
        };
        const url = `https://${this.endpoint}/v1beta1/projects/${this.projectId}/locations/${this.region}/endpoints/openapi/chat/completions`;
        try {
            const response = await this.axiosInstance.post(url, requestBody, {
                headers: {
                    Authorization: `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json',
                    Accept: 'text/event-stream',
                },
                responseType: 'stream',
            });
            let buffer = '';
            let isComplete = false;
            response.data.on('data', (chunk) => {
                buffer += chunk.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';
                for (const line of lines) {
                    if (line.trim() === '')
                        continue;
                    if (line.startsWith('data: ')) {
                        const data = line.slice(6);
                        if (data === '[DONE]') {
                            isComplete = true;
                            onChunk('', true);
                            return;
                        }
                        try {
                            const parsed = JSON.parse(data);
                            if (parsed.choices?.[0]?.delta?.content) {
                                onChunk(parsed.choices[0].delta.content, false);
                            }
                        }
                        catch (error) {
                            console.warn('Failed to parse stream chunk:', error);
                        }
                    }
                }
            });
            response.data.on('end', () => {
                if (!isComplete) {
                    // Try to process any remaining data in buffer
                    if (buffer.trim()) {
                        try {
                            const parsed = JSON.parse(buffer);
                            if (parsed.choices?.[0]?.message?.content) {
                                onChunk(parsed.choices[0].message.content, true);
                            }
                        }
                        catch (error) {
                            // Ignore parse errors
                            console.warn('Failed to parse final chunk:', error);
                        }
                    }
                    onChunk('', true);
                }
            });
            response.data.on('error', (error) => {
                console.error('Stream error:', error);
                onChunk('', true);
            });
        }
        catch (error) {
            console.error('DeepSeek stream setup error:', error);
            onChunk('', true);
            if (error instanceof Error) {
                throw new Error(`Stream setup failed: ${error.message}`);
            }
            throw new Error('Stream setup failed: Unknown error');
        }
    }
    async testConnection() {
        try {
            await this.ensureValidToken();
            // Test with a minimal request
            const testResponse = await this.generateContent('Test connection', 'You are a helpful assistant.', {
                maxTokens: 10,
                temperature: 0,
            });
            return !!testResponse && !!testResponse.choices && testResponse.choices.length > 0;
        }
        catch (error) {
            console.error('Connection test failed:', error);
            return false;
        }
    }
    getProjectId() {
        return this.projectId;
    }
    getRegion() {
        return this.region;
    }
    getAccessToken() {
        return this.accessToken;
    }
    isInitialized() {
        return !!this.projectId && !!this.accessToken;
    }
    async validateProjectAccess() {
        if (!this.isInitialized()) {
            return false;
        }
        try {
            await this.generateContent('Ping', 'Respond with "PONG"', {
                maxTokens: 10,
                temperature: 0,
            });
            return true;
        }
        catch (error) {
            console.error('Project access validation failed:', error);
            return false;
        }
    }
    // Helper method to get service info
    getServiceInfo() {
        return {
            projectId: this.projectId,
            region: this.region,
            endpoint: this.endpoint,
            isAuthenticated: !!this.accessToken,
        };
    }
    // Method to clear authentication state
    clearAuth() {
        this.accessToken = null;
        this.tokenExpiry = null;
        this.projectId = null;
    }
    // Method to estimate token count (rough approximation)
    estimateTokenCount(text) {
        // Rough estimate: 1 token ≈ 4 characters for English text
        // This is a simple approximation, actual tokenization is more complex
        return Math.ceil(text.length / 4);
    }
    // Method to split prompt if it's too long
    splitPromptIfNeeded(prompt, maxTokens = 8000) {
        const estimatedTokens = this.estimateTokenCount(prompt);
        if (estimatedTokens <= maxTokens) {
            return [prompt];
        }
        // Simple splitting by sentences (for demonstration)
        // In production, use a proper tokenizer
        const sentences = prompt.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const chunks = [];
        let currentChunk = '';
        let currentTokenCount = 0;
        for (const sentence of sentences) {
            const sentenceTokens = this.estimateTokenCount(sentence);
            if (currentTokenCount + sentenceTokens > maxTokens && currentChunk) {
                chunks.push(currentChunk.trim());
                currentChunk = sentence;
                currentTokenCount = sentenceTokens;
            }
            else {
                currentChunk += (currentChunk ? ' ' : '') + sentence;
                currentTokenCount += sentenceTokens;
            }
        }
        if (currentChunk.trim()) {
            chunks.push(currentChunk.trim());
        }
        return chunks;
    }
}
exports.DeepSeekService = DeepSeekService;
//# sourceMappingURL=DeepSeekService.js.map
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
exports.AuthService = void 0;
// src/services/AuthService.ts - Updated imports
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const google_auth_library_1 = require("google-auth-library");
class AuthService {
    static instance;
    context;
    authConfig = null;
    oauth2Client = null;
    serviceAccountClient = null;
    constructor(context) {
        this.context = context;
    }
    static getInstance(context) {
        if (!AuthService.instance && context) {
            AuthService.instance = new AuthService(context);
        }
        return AuthService.instance;
    }
    async initialize() {
        this.authConfig = await this.loadConfig();
        await this.initializeAuth();
    }
    // Alternative: Use type assertion for simplicity
    async getServiceAccountAccessToken() {
        if (!this.serviceAccountClient) {
            throw new Error('Service account client not initialized');
        }
        // For JWT client
        if ('authorize' in this.serviceAccountClient && typeof this.serviceAccountClient.authorize === 'function') {
            await this.serviceAccountClient.authorize();
            return this.serviceAccountClient.credentials.access_token || '';
        }
        // For BaseExternalAccountClient
        if ('getRequestHeaders' in this.serviceAccountClient) {
            try {
                // Try getAccessToken first
                if ('getAccessToken' in this.serviceAccountClient) {
                    const response = await this.serviceAccountClient.getAccessToken();
                    return response?.token || '';
                }
                // Fallback to headers
                const headers = await this.serviceAccountClient.getRequestHeaders();
                const authHeader = headers['authorization'] || headers['Authorization'];
                if (authHeader?.startsWith('Bearer ')) {
                    return authHeader.substring(7);
                }
            }
            catch (error) {
                throw new Error(`Failed to get access token: ${error}`);
            }
        }
        throw new Error('Unable to retrieve access token from service account client');
    }
    // Type guards remain the same
    isJWTClient(client) {
        return client && typeof client.authorize === 'function';
    }
    isBaseExternalAccountClient(client) {
        return client && typeof client.getRequestHeaders === 'function';
    }
    async authenticate() {
        const authMethod = this.getConfig('authMethod') || 'apiKey';
        switch (authMethod) {
            case 'apiKey':
                return await this.authenticateWithApiKey();
            case 'oauth':
                return await this.authenticateWithOAuth();
            case 'serviceAccount':
                return await this.authenticateWithServiceAccount();
            default:
                throw new Error(`Unsupported auth method: ${authMethod}`);
        }
    }
    async getAccessToken() {
        if (!this.authConfig) {
            throw new Error('Auth not initialized');
        }
        switch (this.authConfig.authMethod) {
            case 'apiKey':
                if (!this.authConfig.apiKey) {
                    throw new Error('API key not configured');
                }
                return this.authConfig.apiKey;
            case 'oauth':
                if (!this.oauth2Client) {
                    throw new Error('OAuth client not initialized');
                }
                const tokenResponse = await this.oauth2Client.getAccessToken();
                return tokenResponse.token || '';
            case 'serviceAccount':
                if (!this.serviceAccountClient) {
                    throw new Error('Service account client not initialized');
                }
                try {
                    const token = await this.getServiceAccountAccessToken();
                    return token;
                }
                catch (error) {
                    throw new Error(`Failed to get service account token: ${error}`);
                }
            default:
                throw new Error('Unsupported auth method');
        }
    }
    getModelName() {
        if (!this.authConfig) {
            return 'gemini-1.5-flash-latest';
        }
        return this.authConfig.customModel || this.authConfig.model;
    }
    getModelConfig() {
        if (!this.authConfig) {
            return {
                temperature: 0.2,
                maxOutputTokens: 2048,
            };
        }
        return {
            temperature: this.authConfig.temperature,
            maxOutputTokens: this.authConfig.maxTokens,
        };
    }
    async authenticateWithApiKey() {
        const apiKey = this.getConfig('apiKey');
        if (!apiKey) {
            const input = await vscode.window.showInputBox({
                prompt: 'Enter your Gemini API Key',
                placeHolder: 'AIzaSy...',
                password: true,
                ignoreFocusOut: true,
                validateInput: value => {
                    if (!value || value.trim().length < 10) {
                        return 'Please enter a valid API key';
                    }
                    return null;
                },
            });
            if (input) {
                await this.updateConfig('apiKey', input);
                await this.initialize();
                return true;
            }
            return false;
        }
        return true;
    }
    async authenticateWithOAuth() {
        try {
            const credentials = await this.getOAuthCredentials();
            this.oauth2Client = new google_auth_library_1.OAuth2Client({
                clientId: credentials.client_id,
                clientSecret: credentials.client_secret,
                redirectUri: 'http://localhost:3000/oauth2callback',
            });
            const authUrl = this.oauth2Client.generateAuthUrl({
                access_type: 'offline',
                scope: ['https://www.googleapis.com/auth/cloud-platform'],
                prompt: 'consent',
            });
            // Open browser for authentication
            const open = require('open'); //await import('open');
            await open.default(authUrl);
            // Show input box for authorization code
            const code = await vscode.window.showInputBox({
                prompt: 'Enter authorization code from browser',
                placeHolder: '4/0A...',
                ignoreFocusOut: true,
            });
            if (code) {
                const { tokens } = await this.oauth2Client.getToken(code);
                this.oauth2Client.setCredentials(tokens);
                // Store tokens securely
                await this.context.secrets.store('gemini-oauth-tokens', JSON.stringify(tokens));
                return true;
            }
            return false;
        }
        catch (error) {
            vscode.window.showErrorMessage(`OAuth authentication failed: ${error}`);
            return false;
        }
    }
    async authenticateWithServiceAccount() {
        const serviceAccountPath = this.getConfig('serviceAccountPath');
        if (!serviceAccountPath) {
            const uris = await vscode.window.showOpenDialog({
                canSelectFiles: true,
                canSelectFolders: false,
                canSelectMany: false,
                filters: { 'JSON Files': ['json'] },
                title: 'Select Service Account JSON File',
            });
            if (uris && uris.length > 0) {
                await this.updateConfig('serviceAccountPath', uris[0].fsPath);
                await this.initialize();
                return true;
            }
            return false;
        }
        try {
            await this.initializeServiceAccount();
            return true;
        }
        catch (error) {
            vscode.window.showErrorMessage(`Service account authentication failed: ${error}`);
            return false;
        }
    }
    async getOAuthCredentials() {
        // Try to load from configuration
        const configPath = path.join(os.homedir(), '.config', 'gemini-oauth-credentials.json');
        if (fs.existsSync(configPath)) {
            return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
        }
        // Create template and guide user
        const template = {
            client_id: 'YOUR_CLIENT_ID.apps.googleusercontent.com',
            client_secret: 'YOUR_CLIENT_SECRET',
            project_id: 'YOUR_PROJECT_ID',
            auth_uri: 'https://accounts.google.com/o/oauth2/auth',
            token_uri: 'https://oauth2.googleapis.com/token',
            auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
        };
        const content = JSON.stringify(template, null, 2);
        const doc = await vscode.workspace.openTextDocument({
            content: `# Gemini OAuth Credentials\n\nCreate credentials at: https://console.cloud.google.com/apis/credentials\n\n${content}`,
            language: 'json',
        });
        await vscode.window.showTextDocument(doc);
        throw new Error('Please configure OAuth credentials');
    }
    async initializeAuth() {
        if (!this.authConfig)
            return;
        switch (this.authConfig.authMethod) {
            case 'oauth':
                await this.initializeOAuth();
                break;
            case 'serviceAccount':
                await this.initializeServiceAccount();
                break;
        }
    }
    async initializeOAuth() {
        try {
            const tokens = await this.context.secrets.get('gemini-oauth-tokens');
            if (tokens) {
                const tokenData = JSON.parse(tokens);
                this.oauth2Client = new google_auth_library_1.OAuth2Client();
                this.oauth2Client.setCredentials(tokenData);
                // Refresh token if expired
                if (tokenData.expiry_date && Date.now() > tokenData.expiry_date) {
                    await this.oauth2Client.refreshAccessToken();
                }
            }
        }
        catch (error) {
            console.warn('Failed to load OAuth tokens:', error);
        }
    }
    async initializeServiceAccount() {
        if (!this.authConfig?.serviceAccountPath)
            return;
        try {
            const auth = new google_auth_library_1.GoogleAuth({
                keyFile: this.authConfig.serviceAccountPath,
                scopes: ['https://www.googleapis.com/auth/cloud-platform'],
            });
            // Get the client and cast it to the correct type
            const client = await auth.getClient();
            // Type guard to ensure we have the correct client type
            if (this.isValidServiceAccountClient(client)) {
                this.serviceAccountClient = client;
            }
            else {
                throw new Error('Invalid service account client type');
            }
        }
        catch (error) {
            console.warn('Failed to initialize service account:', error);
            throw error;
        }
    }
    // Helper to validate the service account client type
    isValidServiceAccountClient(client) {
        // Check if it's a JWT client
        if (this.isJWTClient(client)) {
            return true;
        }
        // Check if it's a BaseExternalAccountClient
        if (this.isBaseExternalAccountClient(client)) {
            return true;
        }
        return false;
    }
    async loadConfig() {
        return {
            authMethod: this.getConfig('authMethod') || 'apiKey',
            apiKey: this.getConfig('apiKey'),
            serviceAccountPath: this.getConfig('serviceAccountPath'),
            model: this.getConfig('model') || 'gemini-1.5-flash-latest',
            customModel: this.getConfig('customModel'),
            maxTokens: this.getConfig('maxTokens') || 2048,
            temperature: this.getConfig('temperature') || 0.2,
        };
    }
    getConfig(key) {
        const config = vscode.workspace.getConfiguration('geminiReviewer');
        return config.get(key);
    }
    async updateConfig(key, value) {
        const config = vscode.workspace.getConfiguration('geminiReviewer');
        await config.update(key, value, vscode.ConfigurationTarget.Global);
    }
    // Helper method to clear stored credentials
    async clearCredentials() {
        await this.context.secrets.delete('gemini-oauth-tokens');
        this.oauth2Client = null;
        this.serviceAccountClient = null;
        this.authConfig = null;
    }
    // Method to test authentication
    async testAuthentication() {
        try {
            const token = await this.getAccessToken();
            return !!token && token.length > 0;
        }
        catch (error) {
            console.error('Authentication test failed:', error);
            return false;
        }
    }
}
exports.AuthService = AuthService;
//# sourceMappingURL=AuthService.js.map
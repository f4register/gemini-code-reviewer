// src/services/AuthService.ts - Updated imports
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  GoogleAuth,
  OAuth2Client,
  JWT,
  BaseExternalAccountClient,
  Credentials  // Use Credentials type instead
} from 'google-auth-library';

export interface AuthConfig {
  authMethod: 'apiKey' | 'oauth' | 'serviceAccount';
  apiKey?: string;
  serviceAccountPath?: string;
  model: string;
  customModel?: string;
  maxTokens: number;
  temperature: number;
}

export class AuthService {
  private static instance: AuthService;
  private context: vscode.ExtensionContext;
  private authConfig: AuthConfig | null = null;
  private oauth2Client: OAuth2Client | null = null;
  private serviceAccountClient: JWT | BaseExternalAccountClient | null = null;
  private constructor(context: vscode.ExtensionContext) {
    this.context = context;
  }

  static getInstance(context?: vscode.ExtensionContext): AuthService {
    if (!AuthService.instance && context) {
      AuthService.instance = new AuthService(context);
    }
    return AuthService.instance;
  }

  async initialize(): Promise<void> {
    this.authConfig = await this.loadConfig();
    await this.initializeAuth();
  }

  // Alternative: Use type assertion for simplicity
  private async getServiceAccountAccessToken(): Promise<string> {
    if (!this.serviceAccountClient) {
      throw new Error('Service account client not initialized');
    }

    // For JWT client
    if ('authorize' in this.serviceAccountClient && typeof this.serviceAccountClient.authorize === 'function') {
      await (this.serviceAccountClient as JWT).authorize();
      return (this.serviceAccountClient as JWT).credentials.access_token || '';
    }

    // For BaseExternalAccountClient
    if ('getRequestHeaders' in this.serviceAccountClient) {
      try {
        // Try getAccessToken first
        if ('getAccessToken' in this.serviceAccountClient) {
          const response = await (this.serviceAccountClient as any).getAccessToken();
          return response?.token || '';
        }

        // Fallback to headers
        const headers = await (this.serviceAccountClient as BaseExternalAccountClient).getRequestHeaders();
        const authHeader = headers['authorization'] || headers['Authorization'];
        if (authHeader?.startsWith('Bearer ')) {
          return authHeader.substring(7);
        }
      } catch (error) {
        throw new Error(`Failed to get access token: ${error}`);
      }
    }

    throw new Error('Unable to retrieve access token from service account client');
  }



  // Type guards remain the same
  private isJWTClient(client: any): client is JWT {
    return client && typeof client.authorize === 'function';
  }

  private isBaseExternalAccountClient(client: any): client is BaseExternalAccountClient {
    return client && typeof client.getRequestHeaders === 'function';
  }

  async authenticate(): Promise<boolean> {
    const authMethod = this.getConfig<string>('authMethod') || 'apiKey';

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

  async getAccessToken(): Promise<string> {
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
        } catch (error) {
          throw new Error(`Failed to get service account token: ${error}`);
        }

      default:
        throw new Error('Unsupported auth method');
    }
  }




  getModelName(): string {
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

  private async authenticateWithApiKey(): Promise<boolean> {
    const apiKey = this.getConfig<string>('apiKey');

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

  private async authenticateWithOAuth(): Promise<boolean> {
    try {
      const credentials = await this.getOAuthCredentials();

      this.oauth2Client = new OAuth2Client({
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
    } catch (error) {
      vscode.window.showErrorMessage(`OAuth authentication failed: ${error}`);
      return false;
    }
  }

  private async authenticateWithServiceAccount(): Promise<boolean> {
    const serviceAccountPath = this.getConfig<string>('serviceAccountPath');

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
    } catch (error) {
      vscode.window.showErrorMessage(`Service account authentication failed: ${error}`);
      return false;
    }
  }

  private async getOAuthCredentials(): Promise<any> {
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

  private async initializeAuth(): Promise<void> {
    if (!this.authConfig) return;

    switch (this.authConfig.authMethod) {
      case 'oauth':
        await this.initializeOAuth();
        break;
      case 'serviceAccount':
        await this.initializeServiceAccount();
        break;
    }
  }

  private async initializeOAuth(): Promise<void> {
    try {
      const tokens = await this.context.secrets.get('gemini-oauth-tokens');
      if (tokens) {
        const tokenData = JSON.parse(tokens);
        this.oauth2Client = new OAuth2Client();
        this.oauth2Client.setCredentials(tokenData);

        // Refresh token if expired
        if (tokenData.expiry_date && Date.now() > tokenData.expiry_date) {
          await this.oauth2Client.refreshAccessToken();
        }
      }
    } catch (error) {
      console.warn('Failed to load OAuth tokens:', error);
    }
  }

  private async initializeServiceAccount(): Promise<void> {
    if (!this.authConfig?.serviceAccountPath) return;

    try {
      const auth = new GoogleAuth({
        keyFile: this.authConfig.serviceAccountPath,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });

      // Get the client and cast it to the correct type
      const client = await auth.getClient();

      // Type guard to ensure we have the correct client type
      if (this.isValidServiceAccountClient(client)) {
        this.serviceAccountClient = client as JWT | BaseExternalAccountClient;
      } else {
        throw new Error('Invalid service account client type');
      }
    } catch (error) {
      console.warn('Failed to initialize service account:', error);
      throw error;
    }
  }

  // Helper to validate the service account client type
  private isValidServiceAccountClient(client: any): boolean {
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

  private async loadConfig(): Promise<AuthConfig> {
    return {
      authMethod: this.getConfig<'apiKey' | 'oauth' | 'serviceAccount'>('authMethod') || 'apiKey',
      apiKey: this.getConfig<string>('apiKey'),
      serviceAccountPath: this.getConfig<string>('serviceAccountPath'),
      model: this.getConfig<string>('model') || 'gemini-1.5-flash-latest',
      customModel: this.getConfig<string>('customModel'),
      maxTokens: this.getConfig<number>('maxTokens') || 2048,
      temperature: this.getConfig<number>('temperature') || 0.2,
    };
  }

  private getConfig<T>(key: string): T | undefined {
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    return config.get<T>(key);
  }

  private async updateConfig(key: string, value: any): Promise<void> {
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    await config.update(key, value, vscode.ConfigurationTarget.Global);
  }

  // Helper method to clear stored credentials
  async clearCredentials(): Promise<void> {
    await this.context.secrets.delete('gemini-oauth-tokens');
    this.oauth2Client = null;
    this.serviceAccountClient = null;
    this.authConfig = null;
  }

  // Method to test authentication
  async testAuthentication(): Promise<boolean> {
    try {
      const token = await this.getAccessToken();
      return !!token && token.length > 0;
    } catch (error) {
      console.error('Authentication test failed:', error);
      return false;
    }
  }
}

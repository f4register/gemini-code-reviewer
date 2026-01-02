// src/managers/ProjectScanner.ts
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';

export interface ScanOptions {
  includePatterns?: string[];
  excludePatterns?: string[];
  maxFileSize?: number;
  followSymlinks?: boolean;
  respectGitignore?: boolean;
  scanDepth?: number;
  includeHidden?: boolean;
}

export interface ScanResult {
  files: ScannedFile[];
  stats: ScanStatistics;
  errors: ScanError[];
}

export interface ScannedFile {
  path: string;
  relativePath: string;
  size: number;
  modified: Date;
  language?: string;
  isBinary?: boolean;
  isTestFile?: boolean;
  isConfigFile?: boolean;
  checksum?: string;
}

export interface ScanStatistics {
  totalFiles: number;
  totalSize: number;
  scannedFiles: number;
  skippedFiles: number;
  erroredFiles: number;
  languages: Record<string, number>;
  scanDuration: number;
  averageFileSize: number;
}

export interface ScanError {
  filePath: string;
  error: string;
  timestamp: Date;
}

export class ProjectScanner {
  private workspaceRoot: string | undefined;
  private defaultIncludePatterns: string[];
  private defaultExcludePatterns: string[];
  private languageExtensions: Map<string, string[]>;
  private testFilePatterns: RegExp[];
  private configFilePatterns: string[];

  constructor() {
    this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

    this.defaultIncludePatterns = [
      '**/*.js',
      '**/*.ts',
      '**/*.jsx',
      '**/*.tsx',
      '**/*.py',
      '**/*.java',
      '**/*.cpp',
      '**/*.c',
      '**/*.cs',
      '**/*.go',
      '**/*.rs',
      '**/*.rb',
      '**/*.php',
      '**/*.swift',
      '**/*.kt',
      '**/*.scala',
      '**/*.hs',
      '**/*.lua',
      '**/*.pl',
      '**/*.r',
      '**/*.sh',
      '**/*.sql',
      '**/*.json',
      '**/*.yaml',
      '**/*.yml',
      '**/*.xml',
      '**/*.html',
      '**/*.htm',
      '**/*.css',
      '**/*.scss',
      '**/*.less',
      '**/*.md',
      '**/*.txt',
    ];

    this.defaultExcludePatterns = [
      '**/node_modules/**',
      '**/bower_components/**',
      '**/.git/**',
      '**/.svn/**',
      '**/.hg/**',
      '**/CVS/**',
      '**/.DS_Store/**',
      '**/dist/**',
      '**/build/**',
      '**/out/**',
      '**/target/**',
      '**/*.min.js',
      '**/*.min.css',
      '**/*.map',
      '**/.vscode/**',
      '**/.idea/**',
      '**/.vs/**',
      '**/coverage/**',
      '**/__pycache__/**',
      '**/*.pyc',
      '**/*.pyo',
      '**/*.pyd',
      '**/.pytest_cache/**',
      '**/.mypy_cache/**',
    ];

    this.languageExtensions = new Map([
      ['javascript', ['.js', '.jsx']],
      ['typescript', ['.ts', '.tsx']],
      ['python', ['.py', '.pyw']],
      ['java', ['.java']],
      ['cpp', ['.cpp', '.cc', '.cxx', '.h', '.hpp', '.hxx']],
      ['c', ['.c', '.h']],
      ['csharp', ['.cs']],
      ['go', ['.go']],
      ['rust', ['.rs']],
      ['ruby', ['.rb']],
      ['php', ['.php']],
      ['swift', ['.swift']],
      ['kotlin', ['.kt', '.kts']],
      ['scala', ['.scala']],
      ['haskell', ['.hs']],
      ['lua', ['.lua']],
      ['perl', ['.pl', '.pm']],
      ['r', ['.r', '.R']],
      ['shell', ['.sh', '.bash', '.zsh']],
      ['sql', ['.sql']],
      ['json', ['.json']],
      ['yaml', ['.yaml', '.yml']],
      ['xml', ['.xml']],
      ['html', ['.html', '.htm']],
      ['css', ['.css']],
      ['scss', ['.scss']],
      ['less', ['.less']],
      ['markdown', ['.md', '.markdown']],
      ['text', ['.txt']],
    ]);

    this.testFilePatterns = [
      /\.test\./i,
      /\.spec\./i,
      /_test\./i,
      /_spec\./i,
      /Test\./,
      /Spec\./,
      /\/test\//i,
      /\/spec\//i,
      /\/__tests__\//,
      /\/__specs__\//,
    ];

    this.configFilePatterns = [
      'package.json',
      'package-lock.json',
      'yarn.lock',
      'tsconfig.json',
      'webpack.config',
      'dockerfile',
      '.env',
      '.gitignore',
      'Makefile',
      'CMakeLists.txt',
      'pom.xml',
      'build.gradle',
      'gradle.properties',
      'settings.gradle',
      'Cargo.toml',
      'Cargo.lock',
      'requirements.txt',
      'setup.py',
      'pyproject.toml',
      'go.mod',
      'go.sum',
      'composer.json',
      'composer.lock',
      'Gemfile',
      'Gemfile.lock',
      '.eslintrc',
      '.prettierrc',
      '.babelrc',
      'webpack.config',
      'rollup.config',
      'vite.config',
      'jest.config',
      'karma.conf',
      '.travis.yml',
      'azure-pipelines.yml',
      'github-workflows',
      '.github/workflows',
      'docker-compose.yml',
    ];
  }

  async scanProject(options?: ScanOptions): Promise<ScanResult> {
    const startTime = Date.now();
    const stats: ScanStatistics = {
      totalFiles: 0,
      totalSize: 0,
      scannedFiles: 0,
      skippedFiles: 0,
      erroredFiles: 0,
      languages: {},
      scanDuration: 0,
      averageFileSize: 0,
    };

    const errors: ScanError[] = [];
    const files: ScannedFile[] = [];

    if (!this.workspaceRoot) {
      throw new Error('No workspace folder open. Please open a folder in VS Code.');
    }

    try {
      // Get configuration
      const config = vscode.workspace.getConfiguration('geminiReviewer');
      const maxFileSize = options?.maxFileSize || config.get('maxFileSize') || 1024 * 1024; // 1MB default
      const includePatterns =
        options?.includePatterns || config.get('includePatterns') || this.defaultIncludePatterns;
      const excludePatterns =
        options?.excludePatterns || config.get('excludePatterns') || this.defaultExcludePatterns;
      const followSymlinks = options?.followSymlinks ?? false;
      const scanDepth = options?.scanDepth ?? 10;
      const includeHidden = options?.includeHidden ?? false;

      // Read .gitignore if exists and respectGitignore is true
      const gitignorePatterns = await this.getGitignorePatterns();
      if (gitignorePatterns.length > 0) {
        excludePatterns.push(...gitignorePatterns);
      }

      // Get all files matching patterns
      const allFiles = await this.findFiles(
        includePatterns,
        excludePatterns,
        followSymlinks,
        scanDepth,
        includeHidden
      );

      stats.totalFiles = allFiles.length;

      // Process files in batches
      const batchSize = 50;
      for (let i = 0; i < allFiles.length; i += batchSize) {
        const batch = allFiles.slice(i, i + batchSize);
        const batchPromises = batch.map(filePath =>
          this.processFile(filePath, maxFileSize).catch(error => {
            stats.erroredFiles++;
            errors.push({
              filePath,
              error: error.message,
              timestamp: new Date(),
            });
            return null;
          })
        );

        const batchResults = await Promise.all(batchPromises);

        for (const result of batchResults) {
          if (result) {
            files.push(result);
            stats.scannedFiles++;
            stats.totalSize += result.size;

            // Update language statistics
            if (result.language) {
              stats.languages[result.language] = (stats.languages[result.language] || 0) + 1;
            }
          } else {
            stats.skippedFiles++;
          }
        }

        // Report progress
        const progress = (((i + batch.length) / allFiles.length) * 100).toFixed(1);
        vscode.window.setStatusBarMessage(`Scanning project... ${progress}% complete`, 1000);
      }

      // Calculate statistics
      stats.scanDuration = Date.now() - startTime;
      stats.averageFileSize =
        stats.scannedFiles > 0 ? Math.round(stats.totalSize / stats.scannedFiles) : 0;

      vscode.window.setStatusBarMessage(
        `Project scan complete: ${stats.scannedFiles} files scanned`,
        3000
      );

      return { files, stats, errors };
    } catch (error: any) {
      throw new Error(`Project scan failed: ${error.message}`);
    }
  }

  async scanFile(filePath: string, options?: ScanOptions): Promise<ScannedFile> {
    const maxFileSize =
      options?.maxFileSize ||
      vscode.workspace.getConfiguration('geminiReviewer').get('maxFileSize') ||
      1024 * 1024;

    return this.processFile(filePath, maxFileSize);
  }

  async scanFiles(filePaths: string[], options?: ScanOptions): Promise<ScanResult> {
    const startTime = Date.now();
    const stats: ScanStatistics = {
      totalFiles: filePaths.length,
      totalSize: 0,
      scannedFiles: 0,
      skippedFiles: 0,
      erroredFiles: 0,
      languages: {},
      scanDuration: 0,
      averageFileSize: 0,
    };

    const errors: ScanError[] = [];
    const files: ScannedFile[] = [];

    const maxFileSize =
      options?.maxFileSize ||
      vscode.workspace.getConfiguration('geminiReviewer').get('maxFileSize') ||
      1024 * 1024;

    // Process files in batches
    const batchSize = 20;
    for (let i = 0; i < filePaths.length; i += batchSize) {
      const batch = filePaths.slice(i, i + batchSize);
      const batchPromises = batch.map(filePath =>
        this.processFile(filePath, maxFileSize).catch(error => {
          stats.erroredFiles++;
          errors.push({
            filePath,
            error: error.message,
            timestamp: new Date(),
          });
          return null;
        })
      );

      const batchResults = await Promise.all(batchPromises);

      for (const result of batchResults) {
        if (result) {
          files.push(result);
          stats.scannedFiles++;
          stats.totalSize += result.size;

          if (result.language) {
            stats.languages[result.language] = (stats.languages[result.language] || 0) + 1;
          }
        } else {
          stats.skippedFiles++;
        }
      }
    }

    stats.scanDuration = Date.now() - startTime;
    stats.averageFileSize =
      stats.scannedFiles > 0 ? Math.round(stats.totalSize / stats.scannedFiles) : 0;

    return { files, stats, errors };
  }

  private async findFiles(
    includePatterns: string[],
    excludePatterns: string[],
    followSymlinks: boolean,
    scanDepth: number,
    includeHidden: boolean
  ): Promise<string[]> {
    if (!this.workspaceRoot) {
      return [];
    }

    const allFiles: string[] = [];

    for (const pattern of includePatterns) {
      try {
        const matches = await glob(pattern, {
          cwd: this.workspaceRoot,
          ignore: excludePatterns,
          nodir: true,
          absolute: true,
          follow: followSymlinks,
          dot: includeHidden,
          maxDepth: scanDepth,
        });

        allFiles.push(...matches);
      } catch (error) {
        console.warn(`Failed to process pattern ${pattern}:`, error);
      }
    }

    // Remove duplicates and sort
    return [...new Set(allFiles)].sort();
  }

  private async processFile(filePath: string, maxFileSize: number): Promise<ScannedFile> {
    try {
      const stats = await fs.promises.stat(filePath);

      // Check file size
      if (stats.size > maxFileSize) {
        throw new Error(`File too large: ${stats.size} bytes (max: ${maxFileSize} bytes)`);
      }

      // Skip directories
      if (stats.isDirectory()) {
        throw new Error('Is a directory');
      }

      // Skip symlinks if not following
      if (stats.isSymbolicLink()) {
        throw new Error('Is a symbolic link');
      }

      // Get relative path
      const relativePath = this.workspaceRoot
        ? path.relative(this.workspaceRoot, filePath)
        : filePath;

      // Detect language
      const language = this.detectLanguage(filePath);

      // Check if it's a test file
      const isTestFile = this.isTestFile(filePath, relativePath);

      // Check if it's a config file
      const isConfigFile = this.isConfigFile(filePath, relativePath);

      // Check if it's binary
      const isBinary = await this.isBinaryFile(filePath);

      // Calculate checksum for caching
      const checksum = await this.calculateChecksum(filePath);

      return {
        path: filePath,
        relativePath,
        size: stats.size,
        modified: stats.mtime,
        language,
        isBinary,
        isTestFile,
        isConfigFile,
        checksum,
      };
    } catch (error: any) {
      throw new Error(`Failed to process file ${filePath}: ${error.message}`);
    }
  }

  private detectLanguage(filePath: string): string | undefined {
    const extension = path.extname(filePath).toLowerCase();

    for (const [language, extensions] of this.languageExtensions.entries()) {
      if (extensions.includes(extension)) {
        return language;
      }
    }

    // Special cases
    const fileName = path.basename(filePath).toLowerCase();
    if (fileName === 'dockerfile' || fileName.endsWith('.dockerfile')) {
      return 'dockerfile';
    }
    if (fileName === 'makefile' || fileName === 'gnumakefile') {
      return 'makefile';
    }
    if (fileName === 'cmakelists.txt') {
      return 'cmake';
    }

    return undefined;
  }

  private isTestFile(filePath: string, relativePath: string): boolean {
    const fileName = path.basename(filePath);
    const dirName = path.dirname(relativePath);

    // Check file name patterns
    const fileNameMatch = this.testFilePatterns.some(
      pattern => pattern.test(fileName) || pattern.test(relativePath)
    );

    // Check directory patterns
    const dirMatch =
      dirName.includes('test') ||
      dirName.includes('spec') ||
      dirName.includes('__tests__') ||
      dirName.includes('__specs__');

    return fileNameMatch || dirMatch;
  }

  private isConfigFile(filePath: string, relativePath: string): boolean {
    const fileName = path.basename(filePath).toLowerCase();
    const dirName = path.dirname(relativePath).toLowerCase();

    // Check exact file names
    for (const configFile of this.configFilePatterns) {
      const configFileLower = configFile.toLowerCase();
      if (
        fileName === configFileLower ||
        fileName.startsWith(configFileLower + '.') ||
        dirName.includes(configFileLower)
      ) {
        return true;
      }
    }

    // Check patterns
    if (fileName.startsWith('.') && fileName.includes('rc')) {
      return true; // .eslintrc, .prettierrc, etc.
    }

    if (fileName.includes('config') || fileName.includes('conf')) {
      return true;
    }

    return false;
  }

  private async isBinaryFile(filePath: string): Promise<boolean> {
    try {
      const buffer = Buffer.alloc(1024);
      const fd = await fs.promises.open(filePath, 'r');
      const { bytesRead } = await fd.read(buffer, 0, 1024, 0);
      await fd.close();

      // Check for null bytes and control characters
      let nullBytes = 0;
      let controlChars = 0;

      for (let i = 0; i < bytesRead; i++) {
        const byte = buffer[i];
        if (byte === 0) nullBytes++;
        if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) {
          controlChars++;
        }
      }

      // If more than 10% are null bytes or control characters, it's likely binary
      return nullBytes / bytesRead > 0.1 || controlChars / bytesRead > 0.3;
    } catch (error) {
      console.warn(`Failed to check if file is binary: ${filePath}`, error);
      return false;
    }
  }

  private async calculateChecksum(filePath: string): Promise<string> {
    try {
      const crypto = require('crypto'); // await import('crypto');
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(filePath);

      return new Promise((resolve, reject) => {
        stream.on('data', data => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', reject);
      });
    } catch (error) {
      console.warn(`Failed to calculate checksum for ${filePath}:`, error);
      return '';
    }
  }

  private async getGitignorePatterns(): Promise<string[]> {
    if (!this.workspaceRoot) {
      return [];
    }

    const gitignorePath = path.join(this.workspaceRoot, '.gitignore');

    try {
      const content = await fs.promises.readFile(gitignorePath, 'utf-8');
      const patterns = content
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'))
        .map(pattern => `**/${pattern}/**`);

      return patterns;
    } catch (error) {
      // .gitignore doesn't exist or can't be read
      return [];
    }
  }

  async getFileContent(filePath: string): Promise<string> {
    try {
      const content = await fs.promises.readFile(filePath, 'utf-8');
      return content;
    } catch (error: any) {
      throw new Error(`Failed to read file ${filePath}: ${error.message}`);
    }
  }

  async getFileLines(filePath: string): Promise<string[]> {
    try {
      const content = await this.getFileContent(filePath);
      return content.split('\n');
    } catch (error) {
      console.warn(`Failed to get lines for ${filePath}:`, error);
      return [];
    }
  }

  async estimateComplexity(filePath: string): Promise<number> {
    try {
      const content = await this.getFileContent(filePath);
      const language = this.detectLanguage(filePath);

      if (!language) {
        return 1; // Default complexity for unknown languages
      }

      // Simple complexity estimation based on lines and patterns
      const lines = content.split('\n');
      let complexity = 1;

      // Different complexity estimation for different languages
      switch (language) {
        case 'javascript':
        case 'typescript':
        case 'java':
        case 'csharp':
          // Count control structures
          const controlPatterns = [
            /if\s*\(/,
            /else\s*if/,
            /for\s*\(/,
            /while\s*\(/,
            /switch\s*\(/,
            /try\s*\{/,
            /catch\s*\(/,
            /throw\s+/,
            /return\s+/,
          ];

          controlPatterns.forEach(pattern => {
            const matches = content.match(new RegExp(pattern.source, 'g'));
            if (matches) complexity += matches.length * 0.5;
          });
          break;

        case 'python':
          const pythonPatterns = [
            /if\s+/,
            /elif\s+/,
            /for\s+/,
            /while\s+/,
            /try:/,
            /except\s+/,
            /raise\s+/,
            /return\s+/,
          ];

          pythonPatterns.forEach(pattern => {
            const matches = content.match(new RegExp(pattern.source, 'g'));
            if (matches) complexity += matches.length * 0.5;
          });
          break;
      }

      // Add based on file size
      complexity += Math.log(lines.length) * 0.3;

      return Math.min(Math.round(complexity * 10) / 10, 10); // Cap at 10
    } catch (error) {
      console.warn(`Failed to estimate complexity for ${filePath}:`, error);
      return 1;
    }
  }

  async getProjectStructure(): Promise<any> {
    if (!this.workspaceRoot) {
      return {};
    }

    try {
      const structure: any = {
        root: this.workspaceRoot,
        files: [],
        directories: [],
        size: 0,
      };

      const scanDir = async (dirPath: string, depth: number = 0): Promise<any> => {
        if (depth > 5) return null; // Limit depth for performance

        const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
        const dirInfo: any = {
          name: path.basename(dirPath),
          path: dirPath,
          files: [],
          subdirectories: [],
        };

        for (const entry of entries) {
          const fullPath = path.join(dirPath, entry.name);

          if (entry.isDirectory()) {
            // Skip common excluded directories
            if (['node_modules', '.git', 'dist', 'build', 'out', 'target'].includes(entry.name)) {
              continue;
            }

            const subDir = await scanDir(fullPath, depth + 1);
            if (subDir) {
              dirInfo.subdirectories.push(subDir);
            }
          } else if (entry.isFile()) {
            try {
              const stats = await fs.promises.stat(fullPath);
              dirInfo.files.push({
                name: entry.name,
                path: fullPath,
                size: stats.size,
                modified: stats.mtime,
                extension: path.extname(entry.name),
              });
            } catch (error) {
              // Skip files we can't stat
            }
          }
        }

        return dirInfo;
      };

      structure.rootDir = await scanDir(this.workspaceRoot);
      return structure;
    } catch (error) {
      console.warn('Failed to get project structure:', error);
      return {};
    }
  }

  async getLanguageDistribution(): Promise<Record<string, number>> {
    const result = await this.scanProject();
    return result.stats.languages;
  }

  async getLargestFiles(count: number = 10): Promise<ScannedFile[]> {
    const result = await this.scanProject();
    return result.files.sort((a, b) => b.size - a.size).slice(0, count);
  }

  async getMostRecentFiles(count: number = 10): Promise<ScannedFile[]> {
    const result = await this.scanProject();
    return result.files.sort((a, b) => b.modified.getTime() - a.modified.getTime()).slice(0, count);
  }

  async getTestFiles(): Promise<ScannedFile[]> {
    const result = await this.scanProject();
    return result.files.filter(file => file.isTestFile);
  }

  async getConfigFiles(): Promise<ScannedFile[]> {
    const result = await this.scanProject();
    return result.files.filter(file => file.isConfigFile);
  }

  async getSourceFiles(): Promise<ScannedFile[]> {
    const result = await this.scanProject();
    return result.files.filter(
      file =>
        !file.isTestFile && !file.isConfigFile && !file.isBinary && file.language !== undefined
    );
  }

  clearCache(): void {
    // Clear any cached data if needed
  }
}

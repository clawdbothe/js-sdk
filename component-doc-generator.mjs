/**
 * Orderly Network Components Documentation Generator
 * Generates AI-friendly documentation and Component Registry from JS-SDK
 */

import { readFileSync, readdirSync, existsSync, writeFileSync } from 'fs';
import { join, dirname, resolve, relative } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = join(__dirname, '..');

/**
 * Component Information
 */
interface ComponentInfo {
  id: string;
  name: string;
  path: string;
  category: string;
  package: string;
  description: string;
  props: Record<string, PropDefinition>;
  dependencies: Dependency[];
  features: Feature[];
  usageExample: string;
}

interface PropDefinition {
  name: string;
  type: string;
  required: boolean;
  default: string;
  description: string;
  options: string[];
}

interface Dependency {
  name: string;
  source: string;
  version?: string;
}

interface Feature {
  id: string;
  name: string;
  category: string;
  description: string;
}

/**
 * Component Categories
 */
const CATEGORIES = {
  trading: {
    id: 'trading',
    name: 'Trading Components',
    description: 'Components for trading, orders, positions, etc.',
    packages: ['@orderly.network/trading', '@orderly.network/perp', '@orderly.network/positions']
  },
  market: {
    id: 'market',
    name: 'Market Components',
    description: 'Components for market data, charts, orderbook, etc.',
    packages: ['@orderly.network/chart', '@orderly.network/orderbook']
  },
  portfolio: {
    id: 'portfolio',
    name: 'Portfolio Components',
    description: 'Components for portfolio, assets, balances, etc.',
    packages: ['@orderly.network/markets', '@orderly.network/portfolio']
  },
  ui: {
    id: 'ui',
    name: 'UI Components',
    description: 'Common UI components (buttons, inputs, modals, etc.)',
    packages: ['@orderly.network/ui', '@orderly.network/ui-connector', '@orderly.network/ui-scaffold']
  },
  wallet: {
    id: 'wallet',
    name: 'Wallet Components',
    description: 'Components for wallet connection, asset management, etc.',
    packages: ['@orderly.network/wallet-connector', '@orderly.network/wallet-connector-privy']
  },
  other: {
    id: 'other',
    name: 'Other Components',
    description: 'Other components (hooks, utils, adapters, etc.)',
    packages: ['@orderly.network/hooks', '@orderly.network/i18n', '@orderly.network/types']
  }
};

/**
 * Extract component information from TypeScript/React file
 */
function extractComponentInfo(filePath: string): ComponentInfo | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    
    // Extract component name from file name
    const fileName = filePath.split('/').pop() || '';
    const componentName = fileName.replace(/\.(tsx?|jsx?)$/, '');
    
    // Extract interface definition (props)
    const propsMatch = content.match(/interface\s+(\w+)\s*extends\s*(?:React\.)?FC<([^>]+)>/);
    const propsInterface = propsMatch ? propsMatch[2] : 'Props';
    const propsMatchSimple = content.match(/type\s+(\w+)\s*=\s*{/);
    
    // Extract dependencies (imports)
    const importMatches = content.matchAll(/import\s+\{[^}]+\}\s+from\s+['"]([^'"]+)['"]/g);
    const dependencies: Dependency[] = [];
    const workspacePackages = new Set([
      '@orderly.network/ui', '@orderly.network/types', '@orderly.network/i18n',
      '@orderly.network/hooks', '@orderly.network/react-app', '@orderly.network/utils',
      '@orderly.network/perp', '@orderly.network/positions', '@orderly.network/markets',
      '@orderly.network/ui-connector', '@orderly.network/ui-scaffold', '@orderly.network/ui-connector',
      '@orderly.network/ui-leverage', '@orderly.network/ui-tpsl', '@orderly.network/ui-share',
      '@orderly.network/ui-tradingview', '@orderly.network/ui-transfer', '@orderly.network/ui-order-entry',
      '@orderly.network/ui-orders', '@orderly.network/ui-positions', '@orderly.network/ui-scaffold',
      '@orderly.network/portfolio', '@orderly.network/chart'
    ]);

    for (const match of importMatches) {
      // Clean up the import statement
      const imports = match[1].replace(/\s+/g, ', ');
      const source = match[2];
      
      // Map to known packages
      if (source.includes('@orderly.network/ui')) {
        dependencies.push({ name: '@orderly.network/ui', source: 'workspace' });
      } else if (source.includes('react')) {
        dependencies.push({ name: 'react', source: 'external' });
      } else if (workspacePackages.has(source)) {
        dependencies.push({ name: source, source: 'workspace' });
      } else if (imports.includes(source)) {
        dependencies.push({ name: source, source: 'external' });
      }
    }

    // Extract i18n usage
    const hasI18n = content.includes('useTranslation(') || content.includes('t(');

    // Extract hooks usage
    const hooksMatches = content.matchAll(/use\w+\(/g);
    const hooks = hooksMatches.map(match => match[0].replace('use', ''));

    // Extract state management
    const hasState = content.includes('useState(') || content.includes('useReducer(');

    // Extract features based on patterns
    const features: Feature[] = [];
    if (hasI18n) {
      features.push({
        id: 'i18n',
        name: 'i18n support',
        category: 'i18n',
        description: 'Supports internationalization'
      });
    }
    if (hooks.length > 0) {
      features.push({
        id: 'hooks',
        name: 'hooks integration',
        category: 'hooks',
        description: 'Uses hooks: ' + hooks.join(', ')
      });
    }
    if (hasState) {
      features.push({
        id: 'state',
        name: 'state management',
        category: 'state',
        description: 'Uses React state (useState/useReducer)'
      });
    }
    if (content.includes('Sortable')) {
      features.push({
        id: 'drag-drop',
        name: 'drag & drop',
        category: 'interaction',
        description: 'Supports drag and drop'
      });
    }
    if (content.includes('Dialog') || content.includes('Modal')) {
      features.push({
        id: 'modal',
        name: 'modal/dialog',
        category: 'interaction',
        description: 'Includes modal or dialog components'
      });
    }
    if (content.includes('Chart') || content.includes('recharts')) {
      features.push({
        id: 'chart',
        name: 'chart',
        category: 'styling',
        description: 'Includes chart components'
      });
    }
    if (content.includes('Table')) {
      features.push({
        id: 'table',
        name: 'table',
        category: 'styling',
        description: 'Includes table components'
      });
    }

    // Extract description from file name or patterns
    const descriptionMatch = content.match(/\/\/.*component.*is/i);
    const description = descriptionMatch ? descriptionMatch[0].replace('//', '').trim() : `${componentName} component from Orderly Network SDK`;

    // Generate usage example
    const usageExample = `import { ${componentName} } from "@orderly.network/${fileName.split('/')[0]}";\n<${componentName} {...props} />`;

    // Determine category based on package directory
    let category = 'other';
    for (const [catId, cat] of Object.entries(CATEGORIES)) {
      if (cat.packages.includes(`@orderly.network/${fileName.split('/')[0]}`)) {
        category = catId;
        break;
      }
    }

    return {
      id: componentName,
      name: componentName,
      path: relative(REPO_ROOT, filePath),
      category,
      package: `@orderly.network/${fileName.split('/')[0]}`,
      description,
      props: propsMatchSimple ? {} : {},
      dependencies,
      features,
      usageExample
    };
  } catch (error) {
    console.error(`Error extracting info from ${filePath}:`, error);
    return null;
  }
}

/**
 * Scan directory for components
 */
function scanDirectory(directory: string, extensions: string[]): ComponentInfo[] {
  const components: ComponentInfo[] = [];

  function scanDir(dir: string) {
    if (!existsSync(dir)) return;
    
    const entries = readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (extensions.some(ext => entry.name.endsWith(ext))) {
        const info = extractComponentInfo(fullPath);
        if (info) {
          components.push(info);
        }
      }
    }
  }

  scanDir(directory);
  return components;
}

/**
 * Generate AI-friendly component documentation
 */
function generateMarkdownDocumentation(components: ComponentInfo[]): string {
  let markdown = `# Orderly Network Components Documentation\n\n`;
  markdown += `> AI-friendly documentation for Orderly Network components\n\n`;
  markdown += `Generated: ${new Date().toISOString()}\n\n`;
  
  markdown += `## Component Summary\n\n`;
  markdown += `Total components: ${components.length}\n`;
  markdown += `Categories: ${Object.keys(CATEGORIES).length}\n\n`;
  
  // Group by category
  const categories = new Map<string, ComponentInfo[]>();
  for (const comp of components) {
    if (!categories.has(comp.category)) {
      categories.set(comp.category, []);
    }
    categories.get(comp.category)!.push(comp);
  }

  // Generate documentation for each category
  for (const [categoryId, categoryComps] of categories) {
    const category = CATEGORIES[categoryId];
    if (!category) continue;

    markdown += `## ${category.name}\n\n`;
    markdown += `${category.description}\n\n`;
    markdown += `**Package**: ${category.packages.join(', ')}\n\n`;
    markdown += `**Components**: ${categoryComps.length}\n\n`;
    
    for (const comp of categoryComps) {
      markdown += `### ${comp.name}\n\n`;
      markdown += `- **Path**: \`${comp.path}\`\n`;
      markdown += `- **Package**: \`${comp.package}\`\n`;
      markdown += `- **Description**: ${comp.description}\n`;
      
      if (comp.dependencies.length > 0) {
        markdown += `- **Dependencies**:\n`;
        const workspaceDeps = comp.dependencies.filter(d => d.source === 'workspace');
        const externalDeps = comp.dependencies.filter(d => d.source === 'external');
        
        if (workspaceDeps.length > 0) {
          markdown += `  - Workspace: ${workspaceDeps.map(d => `\`${d.name}\``).join(', ')}\n`;
        }
        if (externalDeps.length > 0) {
          markdown += `  - External: ${externalDeps.map(d => `\`${d.name}\``).join(', ')}\n`;
        }
      }
      
      if (comp.features.length > 0) {
        markdown += `- **Features**:\n`;
        for (const feature of comp.features) {
          markdown += `  - [${feature.name}]: ${feature.description}\n`;
        }
      }
      
      // Generate usage example
      markdown += `\n\`\`\`typescript\n`;
      markdown += `import { ${comp.name} } from "${comp.package}";\n\n`;
      markdown += `// Example usage of ${comp.name}\n`;
      markdown += `<${comp.name}\n`;
      markdown += `  {/* Component props */}\n`;
      markdown += `/>\n`;
      markdown += `\`\`\`\n\n`;
    }
  }

  // Add integration guidelines
  markdown += `## Integration Guidelines\n\n`;
  markdown += `### Basic Integration\n\n`;
  markdown += `1. Install required packages\n`;
  markdown += `2. Import components\n`;
  markdown += `3. Configure hooks and state\n`;
  markdown += `4. Style with tailwind classes\n\n`;
  
  markdown += `### Advanced Integration\n\n`;
  markdown += `1. Use hooks for global state\n`;
  markdown += `2. Implement custom adapters if needed\n`;
  markdown += `3. Add internationalization\n`;
  markdown += `4. Customize with theme system\n\n`;

  return markdown;
}

/**
 * Generate Component Registry (JSON format for AI Agents)
 */
function generateComponentRegistry(components: ComponentInfo[]): string {
  const registry: Record<string, any> = {};

  for (const comp of components) {
    const category = comp.category;
    
    registry[comp.id] = {
      name: comp.name,
      package: comp.package,
      description: comp.description,
      category: category,
      props: comp.props,
      events: [], // TODO: Extract events from component
      features: comp.features.map(f => ({
        id: f.id,
        name: f.name,
        category: f.category,
        description: f.description
      })),
      dependencies: comp.dependencies,
      usageExample: comp.usageExample,
      example: comp.usageExample
    };
  }

  return JSON.stringify(registry, null, 2);
}

/**
 * Main function
 */
function main() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);
  const rootDir = join(__dirname, '..');

  console.log('📦 Scanning Orderly Network components...');
  const packagesDir = join(rootDir, 'packages');
  const components = scanDirectory(packagesDir, ['.tsx', '.ts']);
  
  console.log(`✅ Found ${components.length} components`);

  // Generate documentation
  console.log('📝 Generating markdown documentation...');
  const documentation = generateMarkdownDocumentation(components);
  
  const docsPath = join(__dirname, 'COMPONENT_DOCUMENTATION.md');
  writeFileSync(docsPath, documentation);
  console.log(`📄 Documentation saved to: ${docsPath}`);

  // Generate registry
  console.log('🔧 Generating component registry...');
  const registry = generateComponentRegistry(components);
  
  const registryPath = join(__dirname, 'COMPONENT_REGISTRY.json');
  writeFileSync(registryPath, registry);
  console.log(`📦 Registry saved to: ${registryPath}`);

  // Generate AI Agent prompt
  console.log('🤖 Generating AI Agent prompt template...');
  const aiPrompt = AI_PROMPT_TEMPLATE.replace('<COMPONENTS>', 
    components.map(c => `- **${c.name}**: ${c.description} (${c.package})`).join('\n')
  );
  
  const aiPromptPath = join(__dirname, 'AI_AGENT_PROMPT.md');
  writeFileSync(aiPromptPath, aiPrompt);
  console.log(`🤖 AI Agent prompt saved to: ${aiPromptPath}`);

  console.log('\n✅ All done!');
  console.log('\n📋 Next steps:');
  console.log(`1. Review component documentation: ${docsPath}`);
  console.log(`2. Review component registry: ${registryPath}`);
  console.log(`3. Review AI Agent prompt: ${aiPromptPath}`);
  console.log(`4. Commit and push to repository`);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { scanDirectory, generateMarkdownDocumentation, generateComponentRegistry };

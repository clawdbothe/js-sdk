/**
 * Orderly Network Components Documentation Generator
 * Generates AI-friendly documentation from JS-SDK repository
 */

import { readFileSync, readdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

interface ComponentInfo {
  name: string;
  path: string;
  props: Record<string, string>;
  dependencies: string[];
  features: string[];
  category: "trading" | "market" | "portfolio" | "ui" | "wallet" | "other";
}

interface RegistryItem {
  id: string;
  name: string;
  description: string;
  category: string;
  props: Record<string, PropDefinition>;
  events: string[];
  example: string;
}

interface PropDefinition {
  type: "string" | "number" | "boolean" | "object" | "array" | "enum" | "function";
  required: boolean;
  default?: unknown;
  desc: string;
  options?: string[];
}

// Component categories
const CATEGORIES = {
  trading: {
    id: "trading",
    name: "Trading Components",
    description: "Components for trading, orders, positions, etc."
  },
  market: {
    id: "market",
    name: "Market Components",
    description: "Components for market data, charts, orderbook, etc."
  },
  portfolio: {
    id: "portfolio",
    name: "Portfolio Components",
    description: "Components for portfolio, assets, balances, etc."
  },
  ui: {
    id: "ui",
    name: "UI Components",
    description: "Common UI components (buttons, inputs, modals, etc.)"
  },
  wallet: {
    id: "wallet",
    name: "Wallet Components",
    description: "Components for wallet connection, asset management, etc."
  },
  other: {
    id: "other",
    name: "Other Components",
    description: "Other components (hooks, utils, adapters, etc.)"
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
    const importMatches = content.matchAll(/import\s+{([^}]+)}\s+from\s+['"]([^'"]+)['"]/g);
    const dependencies = importMatches.map(match => {
      // Clean up the import statement
      const imports = match[1].replace(/\s+/g, ', ');
      const source = match[2];
      
      // Map to known packages
      if (source.includes('@orderly.network/ui')) return '@orderly.network/ui';
      if (source.includes('react')) return 'react';
      
      // Extract individual package names
      return imports.split(',').filter(imp => imp.startsWith('@'));
    }).flat();

    // Extract i18n usage
    const hasI18n = content.includes('useTranslation(') || content.includes('t(');

    // Extract hooks usage
    const hooksMatches = content.matchAll(/use\w+\(/g);
    const hooks = hooksMatches.map(match => match[0].replace('use', ''));

    // Extract state management
    const hasState = content.includes('useState(') || content.includes('useReducer(');

    // Extract features based on patterns
    const features: string[] = [];
    if (hasI18n) features.push('i18n support');
    if (hooks.length > 0) features.push(`hooks: ${hooks.join(', ')}`);
    if (hasState) features.push('state management');
    if (content.includes('Sortable')) features.push('drag & drop');
    if (content.includes('Dialog') || content.includes('Modal')) features.push('modal/dialog');
    if (content.includes('Chart')) features.push('chart');
    if (content.includes('Table')) features.push('table');

    return {
      name: componentName,
      path: filePath,
      props: propsMatchSimple ? {} : {}, // TODO: Parse props more accurately
      dependencies,
      features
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
function generateComponentDocumentation(components: ComponentInfo[]): string {
  let markdown = `# Orderly Network Components Documentation\n\n`;
  markdown += `> AI-friendly documentation for Orderly Network components\n\n`;
  markdown += `Generated on: ${new Date().toISOString()}\n\n`;
  
  markdown += `## Component Summary\n\n`;
  markdown += `Total components: ${components.length}\n\n`;
  
  // Group by category
  const categories = new Map<string, ComponentInfo[]>();
  for (const comp of components) {
    const category = CATEGORIES.trading.id; // TODO: Auto-categorize
    if (!categories.has(category)) {
      categories.set(category, []);
    }
    categories.get(category)!.push(comp);
  }

  // Generate documentation for each category
  for (const [categoryId, categoryComps] of categories) {
    const category = Object.values(CATEGORIES).find(c => c.id === categoryId);
    if (!category) continue;

    markdown += `## ${category.name}\n\n`;
    markdown += `${category.description}\n\n`;
    
    for (const comp of categoryComps) {
      markdown += `### ${comp.name}\n\n`;
      markdown += `- **Path**: \`${comp.path}\`\n`;
      markdown += `- **Features**: ${comp.features.join(', ') || 'None'}\n`;
      markdown += `- **Dependencies**: ${comp.dependencies.filter(d => d.startsWith('@')).join(', ') || 'None'}\n`;
      markdown += `\n`;
      
      // Generate code example (simplified)
      markdown += `\`\`\`typescript\n`;
      markdown += `import { ${comp.name} } from "${comp.path.replace('/home/ubuntu/.openclaw/workspace/orderly-js-sdk-fork/', '')}";\n`;
      markdown += `\n`;
      
      // Generate usage example
      markdown += `// Basic usage\n`;
      markdown += `<${comp.name}\n`;
      markdown += `  {/* Component props */}\n`;
      markdown += `/>\n`;
      markdown += `\`\`\`\n\n`;
    }
  }

  return markdown;
}

/**
 * Generate Component Registry for AI Agents
 */
function generateComponentRegistry(components: ComponentInfo[]): string {
  const registry: Record<string, RegistryItem> = {};

  for (const comp of components) {
    // TODO: Categorize automatically
    const category = comp.name.includes('Risk') || comp.name.includes('Order') ? 'trading' : 'other';
    
    registry[comp.name] = {
      id: comp.name,
      name: comp.name,
      description: `${comp.features.join(', ')} component from Orderly Network SDK`,
      category,
      props: comp.props,
      events: [], // TODO: Extract events from component
      example: `// Example usage of ${comp.name}`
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
  const rootDir = join(__dirname, 'orderly-js-sdk-fork', 'packages', 'trading', 'src', 'components');

  console.log('📦 Scanning components...');
  const components = scanDirectory(rootDir, ['.tsx', '.ts']);
  
  console.log(`✅ Found ${components.length} components`);

  // Generate documentation
  console.log('📝 Generating documentation...');
  const documentation = generateComponentDocumentation(components);
  
  const docsPath = join(__dirname, 'COMPONENT_DOCUMENTATION.md');
  require('fs').writeFileSync(docsPath, documentation);
  console.log(`📄 Documentation saved to: ${docsPath}`);

  // Generate registry
  console.log('🔧 Generating component registry...');
  const registry = generateComponentRegistry(components);
  
  const registryPath = join(__dirname, 'COMPONENT_REGISTRY.json');
  require('fs').writeFileSync(registryPath, registry);
  console.log(`📦 Registry saved to: ${registryPath}`);

  console.log('✅ All done!');
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { scanDirectory, generateComponentDocumentation, generateComponentRegistry };

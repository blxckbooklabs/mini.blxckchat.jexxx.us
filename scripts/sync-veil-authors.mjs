import fs from 'fs';
import path from 'path';

// Define the source directory for VEIL authors
const sourceDir = path.resolve(process.cwd(), '../veil.jexxx.us/content/authors');
const outputFile = path.resolve(process.cwd(), 'src/utils/veil-authors.ts');

if (!fs.existsSync(sourceDir)) {
  console.error(`Source directory not found: ${sourceDir}`);
  process.exit(1);
}

const authors = [];
const files = fs.readdirSync(sourceDir).filter(f => f.endsWith('.md') && !f.includes('deborah') && !f.includes('hagar'));

for (const file of files) {
  const content = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  
  // Extract frontmatter using a simple regex since we don't have gray-matter in this script
  const match = content.match(/---\n([\s\S]*?)\n---/);
  if (match && match[1]) {
    const frontmatter = match[1];
    const data = {};
    
    // Parse simple key-value YAML (assuming standard format)
    const lines = frontmatter.split('\n');
    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > -1) {
        const key = line.substring(0, colonIndex).trim();
        let value = line.substring(colonIndex + 1).trim();
        // Remove quotes if present
        if (value.startsWith('"') && value.endsWith('"')) {
          value = value.substring(1, value.length - 1);
        } else if (value.startsWith("'") && value.endsWith("'")) {
          value = value.substring(1, value.length - 1);
        }
        data[key] = value;
      }
    }
    
    // Fallbacks
    const base = file.replace('.md', '');
    const slug = data.slug || base.toLowerCase().replace(/\s+/g, '-');
    
    // Format image - if it doesn't start with http, assume it's from veil.jexxx.us
    let avatarUrl = data.avatar || '';
    if (avatarUrl && !avatarUrl.startsWith('http')) {
      // It's a local path in veil, prefix it with veil domain
      avatarUrl = `https://veil.jexxx.us${avatarUrl.startsWith('/') ? '' : '/'}${avatarUrl}`;
    }
    
    authors.push({
      id: slug,
      name: data.name || base,
      email: data.email || '',
      slug,
      avatar: avatarUrl,
      description: data.description || data.bio || '',
    });
  }
}

const fileContent = `// Auto-generated from veil.jexxx.us/src/content/authors
export interface VeilAuthor {
  id: string;
  name: string;
  email: string;
  slug: string;
  avatar: string;
  description: string;
}

export const VEIL_AUTHORS: VeilAuthor[] = ${JSON.stringify(authors, null, 2)};
`;

fs.writeFileSync(outputFile, fileContent);
console.log(`Successfully generated ${outputFile} with ${authors.length} authors.`);

#!/usr/bin/env node
'use strict';

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const inputPath = process.argv[2];
const outputPath = process.argv[3];
if (!inputPath || !outputPath) fail('Usage: node ua-arch-analyze.js <input.json> <output.json>');

const fs = require('fs');
const path = require('path');

let input;
try {
  input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
} catch (e) {
  fail('Failed to read/parse input JSON: ' + e.message);
}

const fileNodes = input.fileNodes || [];
const importEdges = input.importEdges || [];
const allEdges = input.allEdges || [];

if (fileNodes.length === 0) fail('No fileNodes provided');

const nodeById = new Map();
for (const n of fileNodes) nodeById.set(n.id, n);

// ---------- A. Directory Grouping ----------
function dirOf(filePath) {
  const idx = filePath.lastIndexOf('/');
  return idx === -1 ? '' : filePath.slice(0, idx);
}

const paths = fileNodes.map((n) => n.filePath || n.name || '');

function commonPrefix(paths) {
  if (paths.length === 0) return '';
  const split = paths.map((p) => p.split('/'));
  const minLen = Math.min(...split.map((s) => s.length));
  const prefixParts = [];
  for (let i = 0; i < minLen - 1; i++) {
    // -1 so we never consume the filename itself
    const seg = split[0][i];
    if (split.every((s) => s[i] === seg)) {
      prefixParts.push(seg);
    } else {
      break;
    }
  }
  return prefixParts.length ? prefixParts.join('/') + '/' : '';
}

const prefix = commonPrefix(paths);

function extPattern(filePath) {
  const base = path.basename(filePath);
  if (/\.test\.[jt]sx?$/.test(base)) return 'test';
  if (/\.spec\.[jt]sx?$/.test(base)) return 'test';
  if (/\.config\./.test(base)) return 'config';
  if (/\.d\.ts$/.test(base)) return 'types';
  const ext = path.extname(base).replace('.', '') || 'noext';
  return ext;
}

const directoryGroups = {};
const flatStructure = fileNodes.every((n) => {
  const fp = n.filePath || '';
  const rest = prefix ? fp.slice(prefix.length) : fp;
  return rest.indexOf('/') === -1;
});

for (const n of fileNodes) {
  const fp = n.filePath || n.name || '';
  let group;
  if (flatStructure) {
    group = extPattern(fp);
  } else {
    const rest = prefix ? fp.slice(prefix.length) : fp;
    const firstSeg = rest.split('/')[0];
    if (rest.indexOf('/') === -1) {
      // file sits directly at the common-prefix root
      group = prefix ? prefix.replace(/\/$/, '') || 'root' : 'root';
    } else {
      group = firstSeg;
    }
  }
  if (!directoryGroups[group]) directoryGroups[group] = [];
  directoryGroups[group].push(n.id);
}

// ---------- B. Node Type Grouping ----------
const nodeTypeGroups = {};
for (const n of fileNodes) {
  if (!nodeTypeGroups[n.type]) nodeTypeGroups[n.type] = [];
  nodeTypeGroups[n.type].push(n.id);
}

// ---------- C. Import Adjacency Matrix ----------
const fanOut = {};
const fanIn = {};
const adjacency = {}; // id -> Set(imported ids)

for (const n of fileNodes) {
  fanOut[n.id] = 0;
  fanIn[n.id] = 0;
  adjacency[n.id] = new Set();
}

for (const edge of importEdges) {
  if (!nodeById.has(edge.source) || !nodeById.has(edge.target)) continue;
  adjacency[edge.source].add(edge.target);
  fanOut[edge.source] = (fanOut[edge.source] || 0) + 1;
  fanIn[edge.target] = (fanIn[edge.target] || 0) + 1;
}

function groupOf(id) {
  for (const [g, ids] of Object.entries(directoryGroups)) {
    if (ids.includes(id)) return g;
  }
  return null;
}

const idToGroup = {};
for (const [g, ids] of Object.entries(directoryGroups)) {
  for (const id of ids) idToGroup[id] = g;
}

const groupImportsFrom = {}; // group -> Set(groups it imports from)
const groupImportedBy = {}; // group -> Set(groups that import it)
for (const g of Object.keys(directoryGroups)) {
  groupImportsFrom[g] = new Set();
  groupImportedBy[g] = new Set();
}

for (const edge of importEdges) {
  const sg = idToGroup[edge.source];
  const tg = idToGroup[edge.target];
  if (!sg || !tg) continue;
  if (sg !== tg) {
    groupImportsFrom[sg].add(tg);
    groupImportedBy[tg].add(sg);
  }
}

// ---------- D. Cross-Category Dependency Analysis ----------
const crossCategoryMap = new Map();
for (const edge of allEdges) {
  const sn = nodeById.get(edge.source);
  const tn = nodeById.get(edge.target);
  if (!sn || !tn) continue;
  if (sn.type === tn.type) continue;
  const key = sn.type + '->' + tn.type + '->' + edge.type;
  crossCategoryMap.set(key, (crossCategoryMap.get(key) || 0) + 1);
}
const crossCategoryEdges = [];
for (const [key, count] of crossCategoryMap.entries()) {
  const [fromType, toType, edgeType] = key.split('->');
  crossCategoryEdges.push({ fromType, toType, edgeType, count });
}

// ---------- E. Inter-Group Import Frequency ----------
const interGroupMap = new Map();
for (const edge of importEdges) {
  const sg = idToGroup[edge.source];
  const tg = idToGroup[edge.target];
  if (!sg || !tg || sg === tg) continue;
  const key = sg + '=>' + tg;
  interGroupMap.set(key, (interGroupMap.get(key) || 0) + 1);
}
const interGroupImports = [];
for (const [key, count] of interGroupMap.entries()) {
  const [from, to] = key.split('=>');
  interGroupImports.push({ from, to, count });
}

// ---------- F. Intra-Group Import Density ----------
const intraGroupDensity = {};
for (const g of Object.keys(directoryGroups)) {
  let internalEdges = 0;
  let totalEdges = 0;
  for (const edge of importEdges) {
    const sg = idToGroup[edge.source];
    const tg = idToGroup[edge.target];
    if (sg !== g && tg !== g) continue;
    totalEdges++;
    if (sg === g && tg === g) internalEdges++;
  }
  intraGroupDensity[g] = {
    internalEdges,
    totalEdges,
    density: totalEdges > 0 ? +(internalEdges / totalEdges).toFixed(3) : 0,
  };
}

// ---------- G. Directory Pattern Matching ----------
const DIR_PATTERNS = {
  routes: 'api', api: 'api', controllers: 'api', endpoints: 'api', handlers: 'api',
  services: 'service', core: 'service', lib: 'service', domain: 'service', logic: 'service',
  models: 'data', db: 'data', data: 'data', persistence: 'data', repository: 'data', entities: 'data',
  components: 'ui', views: 'ui', pages: 'ui', ui: 'ui', layouts: 'ui', screens: 'ui',
  middleware: 'middleware', plugins: 'middleware', interceptors: 'middleware', guards: 'middleware',
  utils: 'utility', helpers: 'utility', common: 'utility', shared: 'utility', tools: 'utility',
  config: 'config', constants: 'config', env: 'config', settings: 'config',
  __tests__: 'test', test: 'test', tests: 'test', spec: 'test', specs: 'test',
  types: 'types', interfaces: 'types', schemas: 'types', contracts: 'types', dtos: 'types',
  hooks: 'hooks',
  store: 'state', state: 'state', reducers: 'state', actions: 'state', slices: 'state',
  assets: 'assets', static: 'assets', public: 'assets',
  migrations: 'data',
  management: 'config', commands: 'config',
  templatetags: 'utility',
  signals: 'service',
  serializers: 'api',
  cmd: 'entry',
  internal: 'service',
  pkg: 'utility',
  dto: 'types', request: 'types', response: 'types',
  entity: 'data',
  controller: 'api',
  routers: 'api',
  composables: 'service',
  blueprints: 'api',
  mailers: 'service', jobs: 'service', channels: 'service',
  bin: 'entry',
  docs: 'documentation', documentation: 'documentation', wiki: 'documentation',
  deploy: 'infrastructure', deployment: 'infrastructure', infra: 'infrastructure', infrastructure: 'infrastructure',
  '.github': 'ci-cd', '.gitlab': 'ci-cd', '.circleci': 'ci-cd',
  k8s: 'infrastructure', kubernetes: 'infrastructure', helm: 'infrastructure', charts: 'infrastructure',
  terraform: 'infrastructure', tf: 'infrastructure',
  docker: 'infrastructure',
  sql: 'data', database: 'data', schema: 'data',
  e2e: 'test',
};

const patternMatches = {};
for (const g of Object.keys(directoryGroups)) {
  const key = g.toLowerCase();
  if (DIR_PATTERNS[key]) {
    patternMatches[g] = DIR_PATTERNS[key];
  }
}

// ---------- H. Deployment Topology Detection ----------
const infraFiles = [];
let hasDockerfile = false, hasCompose = false, hasK8s = false, hasTerraform = false, hasCI = false;
for (const n of fileNodes) {
  const fp = n.filePath || '';
  const base = path.basename(fp);
  if (/^Dockerfile/.test(base)) { hasDockerfile = true; infraFiles.push(fp); }
  if (/docker-compose/.test(base)) { hasCompose = true; infraFiles.push(fp); }
  if (/\.ya?ml$/.test(base) && /k8s|kubernetes/i.test(fp)) { hasK8s = true; infraFiles.push(fp); }
  if (/\.tf$|\.tfvars$/.test(base)) { hasTerraform = true; infraFiles.push(fp); }
  if (/^\.github\/workflows\//.test(fp) || /\.gitlab-ci\.yml$/.test(base) || /^Jenkinsfile$/.test(base)) {
    hasCI = true; infraFiles.push(fp);
  }
  if (/^Makefile$/.test(base)) infraFiles.push(fp);
}

// ---------- I. Data Pipeline Detection ----------
const schemaFiles = [];
const migrationFiles = [];
const dataModelFiles = [];
const apiHandlerFiles = [];
for (const n of fileNodes) {
  const fp = n.filePath || '';
  const base = path.basename(fp);
  if (/\.sql$/.test(base) || /\.graphql$|\.gql$|\.proto$|\.prisma$/.test(base)) schemaFiles.push(fp);
  if (/migrations?\//.test(fp)) migrationFiles.push(fp);
  if (/models?\//.test(fp) || /\/entities\//.test(fp)) dataModelFiles.push(fp);
  if (/route\.ts$/.test(base) || /\/api\//.test(fp) || /\/routes\//.test(fp) || /\/controllers\//.test(fp)) {
    apiHandlerFiles.push(fp);
  }
}

// ---------- J. Documentation Coverage ----------
const docFiles = fileNodes.filter((n) => n.type === 'document' || /\.md$|\.rst$/.test(n.filePath || ''));
const groupsWithDocsSet = new Set();
for (const d of docFiles) {
  const g = idToGroup[d.id];
  if (g) groupsWithDocsSet.add(g);
}
const totalGroups = Object.keys(directoryGroups).length;
const groupsWithDocs = groupsWithDocsSet.size;
const undocumentedGroups = Object.keys(directoryGroups).filter((g) => !groupsWithDocsSet.has(g));

// ---------- K. Dependency Direction ----------
const dependencyDirection = [];
const seenPairs = new Set();
for (const { from, to, count } of interGroupImports) {
  const pairKey = [from, to].sort().join('|');
  if (seenPairs.has(pairKey)) continue;
  seenPairs.add(pairKey);
  const reverse = interGroupImports.find((x) => x.from === to && x.to === from);
  const reverseCount = reverse ? reverse.count : 0;
  if (count > reverseCount) {
    dependencyDirection.push({ dependent: from, dependsOn: to });
  } else if (reverseCount > count) {
    dependencyDirection.push({ dependent: to, dependsOn: from });
  }
}

// ---------- fileStats ----------
const filesPerGroup = {};
for (const [g, ids] of Object.entries(directoryGroups)) filesPerGroup[g] = ids.length;
const nodeTypeCounts = {};
for (const [t, ids] of Object.entries(nodeTypeGroups)) nodeTypeCounts[t] = ids.length;

const fileFanIn = {};
const fileFanOut = {};
for (const n of fileNodes) {
  fileFanIn[n.id] = fanIn[n.id] || 0;
  fileFanOut[n.id] = fanOut[n.id] || 0;
}

const result = {
  scriptCompleted: true,
  directoryGroups,
  nodeTypeGroups,
  crossCategoryEdges,
  interGroupImports,
  intraGroupDensity,
  patternMatches,
  deploymentTopology: {
    hasDockerfile,
    hasCompose,
    hasK8s,
    hasTerraform,
    hasCI,
    infraFiles: [...new Set(infraFiles)],
  },
  dataPipeline: {
    schemaFiles: [...new Set(schemaFiles)],
    migrationFiles: [...new Set(migrationFiles)],
    dataModelFiles: [...new Set(dataModelFiles)],
    apiHandlerFiles: [...new Set(apiHandlerFiles)],
  },
  docCoverage: {
    groupsWithDocs,
    totalGroups,
    coverageRatio: totalGroups > 0 ? +(groupsWithDocs / totalGroups).toFixed(3) : 0,
    undocumentedGroups,
  },
  dependencyDirection,
  fileStats: {
    totalFileNodes: fileNodes.length,
    filesPerGroup,
    nodeTypeCounts,
  },
  fileFanIn,
  fileFanOut,
};

try {
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
} catch (e) {
  fail('Failed to write output JSON: ' + e.message);
}

process.exit(0);

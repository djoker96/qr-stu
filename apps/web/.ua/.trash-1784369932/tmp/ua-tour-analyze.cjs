#!/usr/bin/env node
// Graph topology analysis for guided tour design.
// Usage: node ua-tour-analyze.cjs <input.json> <output.json>

const fs = require('fs');
const path = require('path');

function fail(msg) {
  console.error('ua-tour-analyze: ' + msg);
  process.exit(1);
}

const inputPath = process.argv[2];
const outputPath = process.argv[3];
if (!inputPath || !outputPath) fail('usage: node ua-tour-analyze.cjs <input.json> <output.json>');

let data;
try {
  data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
} catch (e) {
  fail('failed to read/parse input: ' + e.message);
}

const nodes = Array.isArray(data.nodes) ? data.nodes : [];
const edges = Array.isArray(data.edges) ? data.edges : [];
const layers = Array.isArray(data.layers) ? data.layers : [];

if (nodes.length === 0) fail('no nodes in input');

const nodeById = new Map(nodes.map(n => [n.id, n]));

try {
  // ---- A & B: fan-in / fan-out ----
  const fanIn = new Map();
  const fanOut = new Map();
  const forwardAdj = new Map(); // for BFS: imports/calls edges only
  for (const n of nodes) {
    fanIn.set(n.id, 0);
    fanOut.set(n.id, 0);
    forwardAdj.set(n.id, []);
  }

  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    fanOut.set(e.source, (fanOut.get(e.source) || 0) + 1);
    fanIn.set(e.target, (fanIn.get(e.target) || 0) + 1);
    if (e.type === 'imports' || e.type === 'calls') {
      forwardAdj.get(e.source).push(e.target);
    }
  }

  const fanInRanking = [...fanIn.entries()]
    .map(([id, count]) => ({ id, fanIn: count, name: (nodeById.get(id) || {}).name }))
    .sort((a, b) => b.fanIn - a.fanIn)
    .slice(0, 20);

  const fanOutRanking = [...fanOut.entries()]
    .map(([id, count]) => ({ id, fanOut: count, name: (nodeById.get(id) || {}).name }))
    .sort((a, b) => b.fanOut - a.fanOut)
    .slice(0, 20);

  // ---- C: entry point candidates ----
  const ENTRY_FILENAMES = new Set([
    'index.ts', 'index.js', 'main.ts', 'main.js', 'app.ts', 'app.js', 'server.ts', 'server.js',
    'mod.rs', 'main.go', 'main.py', 'main.rs', 'manage.py', 'app.py', 'wsgi.py', 'asgi.py', 'run.py',
    '__main__.py', 'Application.java', 'Main.java', 'Program.cs', 'config.ru', 'index.php',
    'App.swift', 'Application.kt', 'main.cpp', 'main.c',
    // Next.js App Router specific root entry conventions
    'layout.tsx', 'layout.ts'
  ]);

  const fanOutValues = [...fanOut.values()].sort((a, b) => b - a);
  const fanOutTop10PctThreshold = fanOutValues.length
    ? fanOutValues[Math.max(0, Math.floor(fanOutValues.length * 0.1) - 1)]
    : 0;
  const fanInValues = [...fanIn.values()].sort((a, b) => a - b);
  const fanInBottom25PctThreshold = fanInValues.length
    ? fanInValues[Math.min(fanInValues.length - 1, Math.floor(fanInValues.length * 0.25))]
    : 0;

  function depthFromRoot(filePath) {
    return filePath.split('/').filter(Boolean).length;
  }

  const entryScored = [];
  for (const n of nodes) {
    let score = 0;
    const base = path.basename(n.filePath || n.name || '');
    if (n.type === 'document') {
      if (base === 'README.md' && depthFromRoot(n.filePath) === 1) score += 5;
      else if (/\.md$/.test(base) && depthFromRoot(n.filePath) === 1) score += 2;
    } else {
      if (ENTRY_FILENAMES.has(base)) score += 3;
      if (n.filePath && depthFromRoot(n.filePath) <= 2) score += 1;
      if ((fanOut.get(n.id) || 0) >= fanOutTop10PctThreshold && fanOutTop10PctThreshold > 0) score += 1;
      if ((fanIn.get(n.id) || 0) <= fanInBottom25PctThreshold) score += 1;
    }
    if (score > 0) entryScored.push({ id: n.id, score, name: n.name, summary: n.summary });
  }
  entryScored.sort((a, b) => b.score - a.score);
  const entryPointCandidates = entryScored.slice(0, 5);

  // ---- D: BFS from top code entry point ----
  // Skip document nodes for BFS start (no imports edges).
  let bfsStart = null;
  for (const cand of entryScored) {
    const n = nodeById.get(cand.id);
    if (n && n.type !== 'document') { bfsStart = cand.id; break; }
  }
  if (!bfsStart && nodes.length) bfsStart = nodes[0].id;

  const depthMap = {};
  const order = [];
  const byDepth = {};
  if (bfsStart) {
    const visited = new Set([bfsStart]);
    const queue = [[bfsStart, 0]];
    while (queue.length) {
      const [id, depth] = queue.shift();
      order.push(id);
      depthMap[id] = depth;
      if (!byDepth[depth]) byDepth[depth] = [];
      byDepth[depth].push(id);
      const neighbors = forwardAdj.get(id) || [];
      for (const nb of neighbors) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push([nb, depth + 1]);
        }
      }
    }
  }

  // ---- E: non-code file inventory ----
  const nonCodeFiles = { documentation: [], infrastructure: [], data: [], config: [] };
  for (const n of nodes) {
    if (n.type === 'document') nonCodeFiles.documentation.push({ id: n.id, name: n.name, summary: n.summary });
    else if (n.type === 'service' || n.type === 'pipeline' || n.type === 'resource') nonCodeFiles.infrastructure.push({ id: n.id, name: n.name, type: n.type, summary: n.summary });
    else if (n.type === 'table' || n.type === 'schema' || n.type === 'endpoint') nonCodeFiles.data.push({ id: n.id, name: n.name, type: n.type, summary: n.summary });
    else if (n.type === 'config') nonCodeFiles.config.push({ id: n.id, name: n.name, summary: n.summary });
  }

  // ---- F: tightly coupled clusters ----
  const edgeSet = new Set(edges.filter(e => nodeById.has(e.source) && nodeById.has(e.target)).map(e => e.source + '|' + e.target));
  const undirectedAdj = new Map();
  for (const n of nodes) undirectedAdj.set(n.id, new Set());
  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    undirectedAdj.get(e.source).add(e.target);
    undirectedAdj.get(e.target).add(e.source);
  }

  const bidirectionalPairs = [];
  const seen = new Set();
  for (const e of edges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    const a = e.source, b = e.target;
    if (a === b) continue;
    const key = [a, b].sort().join('|');
    if (seen.has(key)) continue;
    if (edgeSet.has(a + '|' + b) && edgeSet.has(b + '|' + a)) {
      bidirectionalPairs.push([a, b]);
      seen.add(key);
    }
  }

  function countEdgesBetween(nodeList) {
    let count = 0;
    const setL = new Set(nodeList);
    for (const e of edges) {
      if (setL.has(e.source) && setL.has(e.target) && e.source !== e.target) count++;
    }
    return count;
  }

  const clusters = [];
  const usedInCluster = new Set();
  for (const [a, b] of bidirectionalPairs) {
    if (usedInCluster.has(a) || usedInCluster.has(b)) continue;
    const clusterSet = new Set([a, b]);
    let expanded = true;
    while (expanded && clusterSet.size < 5) {
      expanded = false;
      let bestCandidate = null;
      let bestConnections = 0;
      for (const n of nodes) {
        if (clusterSet.has(n.id)) continue;
        const neighbors = undirectedAdj.get(n.id) || new Set();
        let connections = 0;
        for (const c of clusterSet) if (neighbors.has(c)) connections++;
        if (connections >= 2 && connections > bestConnections) {
          bestConnections = connections;
          bestCandidate = n.id;
        }
      }
      if (bestCandidate) {
        clusterSet.add(bestCandidate);
        expanded = true;
      }
    }
    if (clusterSet.size >= 2) {
      const nodeList = [...clusterSet];
      clusters.push({ nodes: nodeList, edgeCount: countEdgesBetween(nodeList) });
      for (const id of nodeList) usedInCluster.add(id);
    }
  }
  clusters.sort((a, b) => b.edgeCount - a.edgeCount);
  const topClusters = clusters.slice(0, 10);

  // ---- G: layers ----
  const layersOut = { count: layers.length, list: layers.map(l => ({ id: l.id, name: l.name, description: l.description })) };

  // ---- H: node summary index ----
  const nodeSummaryIndex = {};
  for (const n of nodes) {
    nodeSummaryIndex[n.id] = { name: n.name, type: n.type, summary: n.summary };
  }

  const result = {
    scriptCompleted: true,
    entryPointCandidates,
    fanInRanking,
    fanOutRanking,
    bfsTraversal: {
      startNode: bfsStart,
      order,
      depthMap,
      byDepth
    },
    nonCodeFiles,
    clusters: topClusters,
    layers: layersOut,
    nodeSummaryIndex,
    totalNodes: nodes.length,
    totalEdges: edges.length
  };

  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
  process.exit(0);
} catch (e) {
  fail('unexpected error: ' + (e && e.stack ? e.stack : e));
}

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { parseCompactRuleset } from '@adguard/dnr-converter';
import { UPSTREAM_FILTER_IDS } from '../src/shared/filter-sources.ts';

const args = process.argv.slice(2);
function option(name, required = false) {
  const at = args.indexOf(name);
  if (at < 0) {
    if (required) throw new Error(`${name} is required`);
    return undefined;
  }
  if (!args[at + 1] || args[at + 1].startsWith('--')) throw new Error(`${name} needs a path`);
  return resolve(args[at + 1]);
}

const baselinePath = option('--baseline', true);
const candidatePath = option('--candidate', true);
const outputPath = option('--output');
const digest = value => createHash('sha256').update(value).digest('hex');
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

function canonicalRule(rule) {
  return JSON.stringify({ priority: rule.priority ?? 1, action: rule.action, condition: rule.condition });
}

function describeRule(rule) {
  const condition = rule.condition ?? {};
  return {
    action: rule.action?.type,
    urlFilter: condition.urlFilter?.slice(0, 160),
    regexFilter: condition.regexFilter?.slice(0, 160),
    resourceTypes: condition.resourceTypes,
  };
}

async function inspect(root) {
  const manifest = await readJson(join(root, 'manifest.json'));
  const snapshot = await readJson(join(root, 'filter-snapshot.json'));
  const resources = new Map(manifest.declarative_net_request.rule_resources.map(item => [Number(item.id.replace(/^ruleset_/, '')), item]));
  const resourceHashes = new Map();
  for (const resource of manifest.declarative_net_request.rule_resources) {
    resourceHashes.set(resource.id, digest(await readFile(join(root, resource.path))));
  }
  const filters = new Map();
  for (const id of UPSTREAM_FILTER_IDS) {
    const info = snapshot.filters.find(item => item.id === id);
    const resource = resources.get(id);
    assert(info && resource, `Required upstream filter ${id} is missing from ${root}`);
    const raw = await readFile(join(root, resource.path));
    assert.equal(digest(raw), info.sha256, `Snapshot checksum mismatch for filter ${id} in ${root}`);
    const entries = JSON.parse(raw);
    assert(Array.isArray(entries), `Ruleset ${id} is not an array`);
    const rules = entries.filter(rule => !rule.metadata);
    assert.equal(rules.length, info.networkRules, `Network rule count mismatch for filter ${id}`);
    const signatures = new Map(), actions = {};
    let regex = 0;
    for (const rule of rules) {
      assert(rule.action?.type && rule.condition, `Incomplete network rule in filter ${id}`);
      actions[rule.action.type] = (actions[rule.action.type] ?? 0) + 1;
      if (rule.condition.regexFilter) regex++;
      const signature = digest(canonicalRule(rule));
      const previous = signatures.get(signature);
      signatures.set(signature, { count: (previous?.count ?? 0) + 1, example: previous?.example ?? describeRule(rule) });
    }
    const sourceLines = new Map();
    const source = parseCompactRuleset(resource.id, entries).filterContent;
    for (const rawLine of source.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('!') || line.startsWith('[')) continue;
      const signature = digest(line);
      const previous = sourceLines.get(signature);
      sourceLines.set(signature, { count: (previous?.count ?? 0) + 1, example: line.slice(0, 160) });
    }
    filters.set(id, { id, name: info.name, group: info.group, version: info.version, updated: info.updated,
      networkRules: rules.length, cosmeticRules: info.cosmeticRules, regex, actions,
      bytes: raw.byteLength, sha256: info.sha256, signatures, sourceLines });
  }
  return {
    root, extensionVersion: manifest.version, packageVersion: snapshot.packageVersion,
    permissions: manifest.permissions, hostPermissions: manifest.host_permissions,
    optionalPermissions: manifest.optional_permissions, optionalHostPermissions: manifest.optional_host_permissions,
    contentScripts: manifest.content_scripts,
    ruleResources: manifest.declarative_net_request.rule_resources,
    resourceHashes,
    filters,
  };
}

function compareEntries(before, after) {
  let added = 0, removed = 0;
  const addedExamples = [], removedExamples = [];
  for (const [signature, item] of after) {
    const count = item.count - (before.get(signature)?.count ?? 0);
    if (count > 0) { added += count; if (addedExamples.length < 5) addedExamples.push(item.example); }
  }
  for (const [signature, item] of before) {
    const count = item.count - (after.get(signature)?.count ?? 0);
    if (count > 0) { removed += count; if (removedExamples.length < 5) removedExamples.push(item.example); }
  }
  return { added, removed, addedExamples, removedExamples };
}

const before = await inspect(baselinePath);
const after = await inspect(candidatePath);
assert.deepEqual(after.permissions, before.permissions, 'Extension permissions changed during filter update');
assert.deepEqual(after.hostPermissions, before.hostPermissions, 'Host permissions changed during filter update');
assert.deepEqual(after.optionalPermissions, before.optionalPermissions, 'Optional permissions changed during filter update');
assert.deepEqual(after.optionalHostPermissions, before.optionalHostPermissions, 'Optional host permissions changed during filter update');
assert.deepEqual(after.contentScripts, before.contentScripts, 'Content script declarations changed during filter update');
const filters = UPSTREAM_FILTER_IDS.map(id => {
  const old = before.filters.get(id), current = after.filters.get(id);
  return {
    id, name: current.name, group: current.group,
    before: { name: old.name, group: old.group, version: old.version, updated: old.updated, networkRules: old.networkRules,
      cosmeticRules: old.cosmeticRules, regex: old.regex, actions: old.actions, bytes: old.bytes, sha256: old.sha256 },
    after: { name: current.name, group: current.group, version: current.version, updated: current.updated, networkRules: current.networkRules,
      cosmeticRules: current.cosmeticRules, regex: current.regex, actions: current.actions, bytes: current.bytes, sha256: current.sha256 },
    networkDiff: compareEntries(old.signatures, current.signatures),
    sourceDiff: compareEntries(old.sourceLines, current.sourceLines),
  };
});
const totalRegex = [...after.filters.values()].reduce((sum, filter) => sum + filter.regex, 0);
assert(totalRegex <= 1000, `Candidate has ${totalRegex} upstream regex rules; review Chrome's packaged regex quota`);
const changed = filters.filter(filter => JSON.stringify(filter.before) !== JSON.stringify(filter.after));
const ruleResourcesChanged = JSON.stringify(before.ruleResources) !== JSON.stringify(after.ruleResources);
const ruleResourceChanges = [...new Set([...before.resourceHashes.keys(), ...after.resourceHashes.keys()])]
  .filter(id => before.resourceHashes.get(id) !== after.resourceHashes.get(id));
const report = {
  baseline: { path: baselinePath, extensionVersion: before.extensionVersion, packageVersion: before.packageVersion },
  candidate: { path: candidatePath, extensionVersion: after.extensionVersion, packageVersion: after.packageVersion },
  upstreamFilters: filters.length, changedFilters: changed.map(filter => filter.id), totalUpstreamRegex: totalRegex,
  ruleResourcesChanged, ruleResourceChanges,
  requiresManualReview: before.packageVersion !== after.packageVersion || changed.length > 0
    || ruleResourcesChanged || ruleResourceChanges.length > 0,
  filters,
  note: 'This audit reports compiled changes. It does not prove ad coverage, absence of false positives, or browser compatibility. Run the build validator and browser regressions before releasing.',
};
if (outputPath) {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ baseline: report.baseline, candidate: report.candidate,
  upstreamFilters: report.upstreamFilters, changedFilters: report.changedFilters,
  ruleResourcesChanged: report.ruleResourcesChanged, ruleResourceChanges: report.ruleResourceChanges,
  requiresManualReview: report.requiresManualReview, output: outputPath ?? null }, null, 2));

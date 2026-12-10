import { CONVENTIONAL_COMMIT_REGEX, DEFAULT_TYPE_TITLES } from './constants.js';
import { GitLogEntry, createIsMajorChange } from './git-log-tools.js';

interface RepositoryMeta {
  owner: string;
  repo: string;
}

const HASH_PREFIX_SIZE = 7;

function buildChangeLine(description: string, hash: string, repositoryMeta: RepositoryMeta, scope?: string) {
  const parts = ['-'];

  if (scope) {
    parts.push(`${scope}:`);
  }

  const hashLink = `([${hash.slice(0, HASH_PREFIX_SIZE)}](https://github.com/${repositoryMeta.owner}/${repositoryMeta.repo}/commit/${hash}))`;
  parts.push(description, hashLink);
  return parts.join(' ');
}

export function buildChangelog(
  gitHistory: readonly GitLogEntry[],
  repositoryMeta: RepositoryMeta,
  typeTitles: Readonly<Record<string, string>> = DEFAULT_TYPE_TITLES,
  majorTypes: readonly string[] = [],
) {
  const isMajorChange = createIsMajorChange(majorTypes);
  const changesByType = new Map<string, string[]>();

  for (const entry of gitHistory) {
    const match = CONVENTIONAL_COMMIT_REGEX.exec(entry.message)?.groups;

    if (!match) {
      continue;
    }

    const { type: _type, scope, description } = match;
    const type = isMajorChange(entry) ? 'breaking' : _type;
    const change = buildChangeLine(description, entry.hash, repositoryMeta, scope);

    const list = changesByType.get(type);
    if (list) {
      list.push(change);
    } else {
      changesByType.set(type, [change]);
    }
  }

  const outputLines: string[] = [];

  const breakingChanges = changesByType.get('breaking');
  if (breakingChanges) {
    changesByType.delete('breaking');
    outputLines.push(`## ${typeTitles.breaking || 'BREAKING CHANGES'}`, ...breakingChanges, '');
  }

  for (const [type, lines] of changesByType) {
    outputLines.push(`## ${typeTitles[type] || type}`, ...lines, '');
  }

  return outputLines.join('\n');
}

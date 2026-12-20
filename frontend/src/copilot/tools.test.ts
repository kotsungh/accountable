import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tools } from './tools';

type Described = { name: string; description: string };

/** The tools the backend sends the model. */
function describedTools(): Described[] {
  const file = join(dirname(fileURLToPath(import.meta.url)), '../../../backend/copilot/tools.json');
  return JSON.parse(readFileSync(file, 'utf8')) as Described[];
}

describe("the Copilot's tools", () => {
  it('are the same list in the browser and in backend/copilot/tools.json', () => {
    const inBrowser = tools.map((tool) => tool.name).sort();
    const described = describedTools()
      .map((tool) => tool.name)
      .sort();
    expect(inBrowser).toEqual(described);
  });

  it('describe every change to the model as a proposal, and no lookup as one', () => {
    const kinds = new Map(tools.map((tool) => [tool.name, tool.kind]));
    for (const { name, description } of describedTools()) {
      expect(description.startsWith('Propose'), name).toBe(kinds.get(name) === 'change');
    }
  });

  it('have nothing that deletes', () => {
    expect(tools.filter((tool) => /delete|remove/i.test(tool.name))).toEqual([]);
  });
});

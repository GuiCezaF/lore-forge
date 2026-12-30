import {
  OBSOLETE_RITUAL_SLUG_MAP,
  seedBookCatalog,
  validateBookCatalog,
  type SeedBookDatabase,
  type SeedBookTransaction,
} from './seed-book';

interface SyntheticPower {
  kind: 'power';
  slug: string;
  name: string;
  minNex: number;
  maxRank: number;
  requiredClassSlug: string | null;
  data: Record<string, unknown>;
}

interface SyntheticRitual {
  kind: 'ritual';
  slug: string;
  name: string;
  minNex: number;
  maxRank: number;
  requiredClassSlug: string | null;
  data: Record<string, unknown>;
}

interface SyntheticCatalog {
  schemaVersion: number;
  rulesetVersion: string;
  origins: Array<{
    slug: string;
    name: string;
    grantedSkills: string[];
  }>;
  paths: Array<{
    classSlug: string;
    slug: string;
    name: string;
    minNex: number;
  }>;
  skills: Array<{ slug: string; name: string }>;
  powers: SyntheticPower[];
  rituals: SyntheticRitual[];
  items: Array<{
    name: string;
    description: string;
    space: number;
    data: Record<string, unknown>;
  }>;
  monsters: Array<{
    name: string;
    description: string;
    data: Record<string, unknown>;
  }>;
}

function createSyntheticMonsterData(): Record<string, unknown> {
  return {
    vd: 10,
    element: 'blood',
    secondaryElements: [],
    creatureType: 'Synthetic Creature',
    size: 'medium',
    defense: 12,
    hp: { max: 20, bloodied: 10 },
    presenceDisturbance: null,
    senses: '',
    movement: '9m',
    resistances: '',
    vulnerabilities: '',
    attributes: {
      agility: 1,
      strength: 1,
      intellect: 1,
      presence: 1,
      vigor: 1,
    },
    skills: [],
    attacks: [],
    abilities: [],
    fearEnigma: null,
  };
}

function createSyntheticItem(
  name: string,
  equipmentType = 'general',
): SyntheticCatalog['items'][number] {
  return {
    name,
    description: 'Synthetic item description',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType,
      category: 0,
      effects: [],
      notes: '',
    },
  };
}

function createSyntheticRitual(
  slug = 'ritual-one',
  name = 'Synthetic Ritual',
): SyntheticRitual {
  return {
    kind: 'ritual',
    slug,
    name,
    minNex: 5,
    maxRank: 4,
    requiredClassSlug: null,
    data: {
      schemaVersion: 1,
      circle: 1,
      baseCostPe: 1,
      elements: ['blood'],
      execution: 'standard',
      range: 'short',
      target: 'one target',
      duration: 'instant',
      resistance: 'none',
      description: 'Synthetic ritual description',
      discente: '',
      verdadeiro: '',
      requiresPath99Slug: null,
    },
  };
}

function createSyntheticCatalog(): SyntheticCatalog {
  return {
    schemaVersion: 1,
    rulesetVersion: 'synthetic-ruleset',
    origins: [
      {
        slug: 'origin-one',
        name: 'Origin One',
        grantedSkills: ['skill-one'],
      },
    ],
    paths: [
      {
        classSlug: 'class-one',
        slug: 'path-one',
        name: 'Path One',
        minNex: 10,
      },
    ],
    skills: [{ slug: 'skill-one', name: 'Skill One' }],
    powers: [
      {
        kind: 'power',
        slug: 'power-one',
        name: 'Power One',
        minNex: 5,
        maxRank: 1,
        requiredClassSlug: null,
        data: {
          schemaVersion: 1,
          powerKind: 'synthetic',
          element: null,
          prerequisites: [],
          description: 'Synthetic power description',
          affinityDescription: '',
        },
      },
    ],
    rituals: [createSyntheticRitual()],
    items: [createSyntheticItem('Synthetic Item A')],
    monsters: [
      {
        name: 'Synthetic Beast A',
        description: 'Synthetic beast description',
        data: createSyntheticMonsterData(),
      },
    ],
  };
}

function createUpsertCatalog(): SyntheticCatalog {
  const catalog = createSyntheticCatalog();
  catalog.items = [
    createSyntheticItem('Synthetic Item A'),
    createSyntheticItem('Synthetic Item B'),
  ];
  catalog.monsters = [
    {
      name: 'Synthetic Beast A',
      description: 'Synthetic beast description',
      data: createSyntheticMonsterData(),
    },
    {
      name: 'Synthetic Beast B',
      description: 'Synthetic beast description',
      data: createSyntheticMonsterData(),
    },
  ];
  return catalog;
}

interface FakeRow {
  id: string;
  name?: string;
  slug?: string;
  kind?: string;
  scope?: string;
  locked?: boolean;
  deletedAt?: string | null;
  [key: string]: unknown;
}

interface FlattenedQuery {
  text: string;
  params: unknown[];
}

interface FakeEvent {
  text: string;
  params: unknown[];
  raw: FlattenedQuery;
}

interface FakeTxHarness {
  db: SeedBookDatabase;
  events: FakeEvent[];
  state: {
    ruleOrigins: Array<{ id: string; ruleset_version: string; slug: string }>;
    ruleGrants: Array<{ origin_id: string; skill_slug: string }>;
    rulePaths: Array<{ class_id: string; slug: string }>;
    ruleSkills: Array<{ ruleset_version: string; slug: string }>;
    ruleOptions: Array<{
      ruleset_version: string;
      kind: string;
      slug: string;
    }>;
    monsters: FakeRow[];
    items: FakeRow[];
  };
}

function flattenQuery(query: unknown): FlattenedQuery {
  const textParts: string[] = [];
  const params: unknown[] = [];
  const visit = (chunk: unknown): void => {
    if (chunk === undefined) {
      return;
    }
    if (Array.isArray(chunk)) {
      for (const child of chunk) {
        visit(child);
      }
      return;
    }
    if (chunk === null || typeof chunk !== 'object') {
      params.push(chunk);
      textParts.push(`$${params.length}`);
      return;
    }
    const record = chunk as {
      queryChunks?: unknown;
      value?: unknown;
    };
    if (record.queryChunks !== undefined) {
      visit(record.queryChunks);
      return;
    }
    if (Array.isArray(record.value)) {
      textParts.push(record.value.join(''));
      return;
    }
    if ('value' in record) {
      params.push(record.value);
      textParts.push(`$${params.length}`);
      return;
    }
    textParts.push(' ');
  };
  visit(query);
  return {
    text: textParts.join('').replace(/\s+/g, ' ').trim(),
    params,
  };
}

function createFakeTx(options?: {
  monsters?: FakeRow[];
  items?: FakeRow[];
}): FakeTxHarness {
  const events: FakeEvent[] = [];
  const state: FakeTxHarness['state'] = {
    ruleOrigins: [],
    ruleGrants: [],
    rulePaths: [],
    ruleSkills: [],
    ruleOptions: [],
    monsters: options?.monsters ? [...options.monsters] : [],
    items: options?.items ? [...options.items] : [],
  };
  let sequence = 0;
  const nextId = (prefix: string): string => {
    sequence += 1;
    return `${prefix}-${sequence}`;
  };
  const ruleClasses = [{ id: 'class-synthetic-id', slug: 'class-one' }];

  const execute = (
    query: unknown,
  ): Promise<{ rows: Array<Record<string, unknown>> }> => {
    const flat = flattenQuery(query);
    const { text, params } = flat;
    events.push({ text, params, raw: flat });
    const ok = (
      rows: Array<Record<string, unknown>> = [],
    ): Promise<{ rows: Array<Record<string, unknown>> }> =>
      Promise.resolve({ rows });

    if (text.startsWith('INSERT INTO rule_origins ')) {
      const [rulesetVersion, slug, name] = params as [string, string, string];
      const existing = state.ruleOrigins.find(
        (row) => row.ruleset_version === rulesetVersion && row.slug === slug,
      );
      if (existing) {
        return ok([{ id: existing.id }]);
      }
      const created = {
        id: nextId('origin'),
        ruleset_version: rulesetVersion,
        slug,
        name,
      };
      state.ruleOrigins.push(created);
      return ok([{ id: created.id }]);
    }
    if (text.startsWith('INSERT INTO rule_origin_skill_grants ')) {
      const [originId, skillSlug] = params as [string, string];
      if (
        !state.ruleGrants.some(
          (row) => row.origin_id === originId && row.skill_slug === skillSlug,
        )
      ) {
        state.ruleGrants.push({ origin_id: originId, skill_slug: skillSlug });
      }
      return ok();
    }
    if (text.startsWith('DELETE FROM rule_origin_skill_grants ')) {
      const [originId, ...allowed] = params as string[];
      state.ruleGrants = state.ruleGrants.filter(
        (row) => row.origin_id !== originId || allowed.includes(row.skill_slug),
      );
      return ok();
    }
    if (text.startsWith('SELECT id, slug FROM rule_classes ')) {
      return ok(ruleClasses);
    }
    if (text.startsWith('INSERT INTO rule_paths ')) {
      const [classId, slug] = params as [string, string];
      if (
        !state.rulePaths.some(
          (row) => row.class_id === classId && row.slug === slug,
        )
      ) {
        state.rulePaths.push({ class_id: classId, slug });
      }
      return ok();
    }
    if (text.startsWith('INSERT INTO rule_skills ')) {
      const [rulesetVersion, slug] = params as [string, string];
      if (
        !state.ruleSkills.some(
          (row) => row.ruleset_version === rulesetVersion && row.slug === slug,
        )
      ) {
        state.ruleSkills.push({ ruleset_version: rulesetVersion, slug });
      }
      return ok();
    }
    if (text.startsWith('INSERT INTO rule_options ')) {
      const [rulesetVersion, kind, slug] = params as [string, string, string];
      if (
        !state.ruleOptions.some(
          (row) =>
            row.ruleset_version === rulesetVersion &&
            row.kind === kind &&
            row.slug === slug,
        )
      ) {
        state.ruleOptions.push({ ruleset_version: rulesetVersion, kind, slug });
      }
      return ok();
    }
    if (text.startsWith('DELETE FROM rule_options ')) {
      const [rulesetVersion, ...allowedSlugs] = params as string[];
      state.ruleOptions = state.ruleOptions.filter(
        (row) =>
          row.ruleset_version !== rulesetVersion ||
          row.kind !== 'ritual' ||
          allowedSlugs.includes(row.slug),
      );
      return ok();
    }
    if (text.startsWith('SELECT id, name FROM monsters ')) {
      return ok(state.monsters.filter((row) => row.deletedAt == null));
    }
    if (text.startsWith('UPDATE monsters ')) {
      const [name, description, data, now, id] = params;
      const row = state.monsters.find((candidate) => candidate.id === id);
      if (row) {
        Object.assign(row, {
          name,
          description,
          data,
          locked: true,
          scope: 'system',
          updated_at: now,
        });
      }
      return ok();
    }
    if (text.startsWith('INSERT INTO monsters ')) {
      const [name, description, data, now] = params;
      const created: FakeRow = {
        id: nextId('monster'),
        scope: 'system',
        name: name as string,
        description,
        data,
        locked: true,
        created_at: now,
        updated_at: now,
        deletedAt: null,
      };
      state.monsters.push(created);
      return ok([created]);
    }
    if (text.startsWith('SELECT id, name FROM items ')) {
      return ok(
        state.items.filter(
          (row) =>
            row.scope === 'system' &&
            row.kind === 'item' &&
            row.deletedAt == null,
        ),
      );
    }
    if (text.startsWith('UPDATE items ')) {
      const [name, description, space, data, now, id] = params;
      const row = state.items.find((candidate) => candidate.id === id);
      if (row) {
        Object.assign(row, {
          name,
          description,
          space,
          data,
          locked: true,
          scope: 'system',
          kind: 'item',
          updated_at: now,
        });
      }
      return ok();
    }
    if (text.startsWith('INSERT INTO items ')) {
      const [name, description, space, data, now] = params;
      const created: FakeRow = {
        id: nextId('item'),
        scope: 'system',
        kind: 'item',
        name: name as string,
        description,
        space,
        data,
        locked: true,
        created_at: now,
        updated_at: now,
        deletedAt: null,
      };
      state.items.push(created);
      return ok([created]);
    }
    if (text.startsWith('SELECT slug FROM rule_origins ')) {
      return ok(state.ruleOrigins.map((row) => ({ slug: row.slug })));
    }
    if (text.startsWith('SELECT class_id, slug FROM rule_paths ')) {
      return ok(state.rulePaths);
    }
    if (text.startsWith('SELECT slug FROM rule_skills ')) {
      return ok(state.ruleSkills.map((row) => ({ slug: row.slug })));
    }
    if (text.startsWith('SELECT kind, slug FROM rule_options ')) {
      return ok(
        state.ruleOptions.map((row) => ({
          kind: row.kind,
          slug: row.slug,
        })),
      );
    }
    if (text.startsWith('SELECT name FROM monsters ')) {
      return ok(
        state.monsters
          .filter((row) => row.scope === 'system' && row.deletedAt == null)
          .map((row) => ({ name: row.name })),
      );
    }
    if (text.startsWith('SELECT name FROM items ')) {
      return ok(
        state.items
          .filter(
            (row) =>
              row.scope === 'system' &&
              row.kind === 'item' &&
              row.deletedAt == null,
          )
          .map((row) => ({ name: row.name })),
      );
    }
    return ok();
  };

  const tx: SeedBookTransaction = { execute };
  const db: SeedBookDatabase = {
    transaction: async <T>(
      callback: (transaction: SeedBookTransaction) => Promise<T>,
    ): Promise<T> => callback(tx),
  };
  return { db, events, state };
}

describe('seed-book', () => {
  it('rejects invalid catalog', () => {
    const invalidVersion = { ...createSyntheticCatalog(), schemaVersion: 2 };
    expect(() => validateBookCatalog(invalidVersion)).toThrow(
      /domain=manifest.*index=0.*name="book-catalog".*field=schemaVersion/,
    );

    const invalidMonster = createSyntheticCatalog();
    invalidMonster.monsters.push({
      name: 'Broken Beast',
      description: 'Synthetic invalid monster',
      data: { ...createSyntheticMonsterData(), defense: -1 },
    });
    expect(() => validateBookCatalog(invalidMonster)).toThrow(
      /domain=monsters.*index=1.*name="Broken Beast".*field=defense/,
    );

    const invalidItem = createSyntheticCatalog();
    invalidItem.items = [createSyntheticItem('Broken Item', 'not-a-real-type')];
    expect(() => validateBookCatalog(invalidItem)).toThrow(
      /domain=items.*index=0.*name="Broken Item".*field=equipmentType/,
    );

    const invalidRitual = createSyntheticCatalog();
    const brokenRitual = createSyntheticRitual(
      'broken-ritual',
      'Broken Ritual',
    );
    brokenRitual.data = { ...brokenRitual.data, circle: 9 };
    invalidRitual.rituals = [brokenRitual];
    expect(() => validateBookCatalog(invalidRitual)).toThrow(
      /domain=rituals.*index=0.*name="Broken Ritual".*field=circle/,
    );

    const invalidPower = createSyntheticCatalog();
    const brokenPower = invalidPower.powers[0];
    brokenPower.name = 'Broken Power';
    brokenPower.data = { ...brokenPower.data, element: 'invalid-element' };
    expect(() => validateBookCatalog(invalidPower)).toThrow(
      /domain=powers.*index=0.*name="Broken Power".*field=element/,
    );
  });

  it('upserts system entities', async () => {
    const existingMonsterId = '00000000-0000-4000-8000-000000000101';
    const existingItemId = '00000000-0000-4000-8000-000000000202';
    const harness = createFakeTx({
      monsters: [
        {
          id: existingMonsterId,
          scope: 'system',
          name: 'synthetic beast a',
          locked: false,
          deletedAt: null,
        },
      ],
      items: [
        {
          id: existingItemId,
          scope: 'system',
          kind: 'item',
          name: 'synthetic item a',
          locked: false,
          deletedAt: null,
        },
      ],
    });
    const catalog = validateBookCatalog(createUpsertCatalog());

    const firstCounts = await seedBookCatalog(harness.db, catalog);
    const secondCounts = await seedBookCatalog(harness.db, catalog);

    const expectedCounts = {
      origins: 1,
      paths: 1,
      skills: 1,
      powers: 1,
      rituals: 1,
      items: 2,
      monsters: 2,
    };
    expect(firstCounts).toEqual(expectedCounts);
    expect(secondCounts).toEqual(expectedCounts);

    expect(harness.state.monsters).toHaveLength(2);
    expect(harness.state.items).toHaveLength(2);
    expect(
      harness.state.monsters.find(
        (row) => row.name?.toLowerCase() === 'synthetic beast a',
      )?.id,
    ).toBe(existingMonsterId);
    expect(
      harness.state.items.find(
        (row) => row.name?.toLowerCase() === 'synthetic item a',
      )?.id,
    ).toBe(existingItemId);
    expect(
      harness.state.monsters.every(
        (row) => row.scope === 'system' && row.locked === true,
      ),
    ).toBe(true);
    expect(
      harness.state.items.every(
        (row) =>
          row.scope === 'system' && row.kind === 'item' && row.locked === true,
      ),
    ).toBe(true);

    expect(
      harness.events.some(
        (event) =>
          event.text.startsWith('DELETE FROM monsters') ||
          event.text.startsWith('DELETE FROM items'),
      ),
    ).toBe(false);
    expect(
      harness.events.some(
        (event) =>
          event.text.startsWith('UPDATE monsters ') &&
          event.params.includes(existingMonsterId),
      ),
    ).toBe(true);
    expect(
      harness.events.some(
        (event) =>
          event.text.startsWith('UPDATE items ') &&
          event.params.includes(existingItemId),
      ),
    ).toBe(true);

    const expectedUpserts: Array<[string, RegExp]> = [
      [
        'INSERT INTO rule_origins ',
        /ON CONFLICT \(ruleset_version, slug\) DO UPDATE/,
      ],
      [
        'INSERT INTO rule_origin_skill_grants ',
        /ON CONFLICT \(origin_id, skill_slug\) DO UPDATE/,
      ],
      ['INSERT INTO rule_paths ', /ON CONFLICT \(class_id, slug\) DO UPDATE/],
      [
        'INSERT INTO rule_skills ',
        /ON CONFLICT \(ruleset_version, slug\) DO UPDATE/,
      ],
      [
        'INSERT INTO rule_options ',
        /ON CONFLICT \(ruleset_version, kind, slug\) DO UPDATE/,
      ],
    ];
    for (const [prefix, pattern] of expectedUpserts) {
      expect(
        harness.events.some(
          (event) => event.text.startsWith(prefix) && pattern.test(event.text),
        ),
      ).toBe(true);
    }
  });

  it('remaps obsolete ritual slugs', async () => {
    expect(OBSOLETE_RITUAL_SLUG_MAP).toMatchObject({
      'amaldicoar-armadura': 'armadura-de-sangue',
      invisibilidade: 'esconder-dos-olhos',
      'fim-da-existencia': 'inexistir',
      'detectar-ameacas': 'deteccao-de-ameacas',
      'ouvir-sussurros': 'ouvir-os-sussurros',
      'vomitar-peste': 'vomitar-pestes',
      possuicao: 'possessao',
      'amaldiçoar-arma': 'amaldicoar-arma',
      'amaldiçoar-tecnologia': 'amaldicoar-tecnologia',
      enfeitiçar: 'enfeiticar',
      'polarizacao-caeotica': 'polarizacao-caotica',
    });

    const harness = createFakeTx();
    const rawCatalog = createSyntheticCatalog();
    rawCatalog.rituals = [
      createSyntheticRitual('inexistir', 'Synthetic Target Ritual'),
    ];
    const catalog = validateBookCatalog(rawCatalog);
    await seedBookCatalog(harness.db, catalog);

    for (const [legacySlug, canonicalSlug] of Object.entries(
      OBSOLETE_RITUAL_SLUG_MAP,
    )) {
      const findIndex = (prefix: string): number =>
        harness.events.findIndex(
          (event) =>
            event.text.startsWith(prefix) &&
            event.params.includes(legacySlug) &&
            event.params.includes(canonicalSlug),
        );
      const deleteRitualIdx = findIndex(
        'DELETE FROM campaign_character_rituals ',
      );
      const updateRitualIdx = findIndex('UPDATE campaign_character_rituals ');
      const deleteSelIdx = findIndex('DELETE FROM character_selections ');
      const updateSelIdx = findIndex('UPDATE character_selections ');
      expect(deleteRitualIdx).toBeGreaterThanOrEqual(0);
      expect(updateRitualIdx).toBeGreaterThan(deleteRitualIdx);
      expect(deleteSelIdx).toBeGreaterThanOrEqual(0);
      expect(updateSelIdx).toBeGreaterThan(deleteSelIdx);
    }

    const cleanupIndex = harness.events.findIndex((event) =>
      event.text.startsWith('DELETE FROM rule_options '),
    );
    const remapIndexes = harness.events
      .map((event, index) => ({ event, index }))
      .filter(
        ({ event }) =>
          event.text.startsWith('DELETE FROM campaign_character_rituals ') ||
          event.text.startsWith('UPDATE campaign_character_rituals ') ||
          event.text.startsWith('DELETE FROM character_selections ') ||
          event.text.startsWith('UPDATE character_selections '),
      )
      .map(({ index }) => index);
    expect(cleanupIndex).toBeGreaterThanOrEqual(0);
    expect(remapIndexes.length).toBeGreaterThan(0);
    expect(Math.max(...remapIndexes)).toBeLessThan(cleanupIndex);
    expect(harness.events[cleanupIndex].params.includes('inexistir')).toBe(
      true,
    );
  });
});

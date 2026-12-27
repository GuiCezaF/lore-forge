import type { CampaignClueStyle } from '../campaign-clues/campaign-clues.dto';
import type { ItemEquipmentData } from '../items/item-equipment-data';

export const RULESET_VERSION = 'op-rpg-1.3';
export const DEMO_GM_PROVIDER_SUBJECT = 'google:mock-dev-id-123';
export const DEMO_PLAYER_PROVIDER_SUBJECT = 'google:mock-test-player-id';

export interface DemoUserInput {
  providerSubject: string;
  email: string;
  shortCode: string;
  name: string;
  picture: string;
}

export interface DemoAttributes {
  agility: number;
  strength: number;
  intellect: number;
  presence: number;
  vigor: number;
}

export type DemoClassSlug = 'combatente' | 'especialista' | 'ocultista';

export interface DemoClassRule {
  baseHp: number;
  hpPerNex: number;
  baseSan: number;
  sanPerNex: number;
  baseEp: number;
}

export const DEMO_CLASS_RULES: Record<DemoClassSlug, DemoClassRule> = {
  combatente: {
    baseHp: 20,
    hpPerNex: 4,
    baseSan: 12,
    sanPerNex: 3,
    baseEp: 2,
  },
  especialista: {
    baseHp: 16,
    hpPerNex: 3,
    baseSan: 16,
    sanPerNex: 4,
    baseEp: 3,
  },
  ocultista: {
    baseHp: 12,
    hpPerNex: 2,
    baseSan: 20,
    sanPerNex: 5,
    baseEp: 4,
  },
};

export interface DemoPcInput {
  campaignId: string | null;
  ownerUserId: string;
  name: string;
  concept: string;
  origin: string;
  characterClass: DemoClassSlug;
  path: string | null;
  nex: number;
  attributes: DemoAttributes;
  skills: string[];
  selections?: Array<{
    category: 'power' | 'ritual';
    name: string;
    rank: number;
  }>;
}

export interface DemoNpcAttackInput {
  name: string;
  test: string;
  damage: string;
  range: string;
  critical: string;
  effect: string;
}

export interface DemoNpcAbilityInput {
  name: string;
  description: string;
  actionCost: string;
}

export interface DemoNpcInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  concept: string;
  npcMode: 'narrative' | 'threat';
  attributes?: DemoAttributes;
  statBlock?: {
    threatLevel: number;
    hp: number;
    defense: number;
    fortitude: number;
    reflex: number;
    will: number;
    perception: number;
    movement: number;
    size: string;
    senses: string;
    notes: string;
    attacks: DemoNpcAttackInput[];
    resistances: Array<{ damageType: string; value: number; kind: string }>;
    abilities: DemoNpcAbilityInput[];
  };
}

export interface DemoMonsterInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  description: string;
  data: unknown;
}

export interface DemoItemInput {
  campaignId: string;
  ownerUserId: string;
  name: string;
  description: string;
  space: number;
  data: ItemEquipmentData;
}

export interface DemoClueInput {
  campaignId: string;
  gmLabel: string;
  title: string;
  privateNotes: string;
  style: CampaignClueStyle;
  text: string;
}

export const DEMO_USERS: Readonly<{
  gm: DemoUserInput;
  player: DemoUserInput;
}> = {
  gm: {
    providerSubject: DEMO_GM_PROVIDER_SUBJECT,
    email: 'investigator@loreforge.local',
    shortCode: 'lf-demo01',
    name: 'Investigador Local',
    picture: 'https://avatar.vercel.sh/investigador',
  },
  player: {
    providerSubject: DEMO_PLAYER_PROVIDER_SUBJECT,
    email: 'player@loreforge.test',
    shortCode: 'lf-demo02',
    name: 'Test Player',
    picture: 'https://avatar.vercel.sh/player',
  },
};

export const DEMO_CAMPAIGNS = {
  one: {
    name: 'Arquivo do Farol Cinza',
    description:
      'Um farol desativado guarda registros de embarcações que nunca existiram.',
  },
  two: {
    name: 'Turno da Estação Vazia',
    description:
      'Uma estação de trem fora de operação ainda anuncia partidas durante a madrugada.',
  },
} as const;

export const DEMO_PCS: ReadonlyArray<
  Omit<DemoPcInput, 'campaignId' | 'ownerUserId'> & {
    campaignKey: 'one' | 'two' | null;
  }
> = [
  {
    campaignKey: 'one',
    name: 'Bianca Arraes',
    concept:
      'Ex-analista de seguros que confia mais em pegadas do que em depoimentos.',
    origin: 'policial',
    characterClass: 'combatente',
    path: 'aniquilador',
    nex: 15,
    attributes: {
      agility: 2,
      strength: 3,
      intellect: 1,
      presence: 1,
      vigor: 2,
    },
    skills: [
      'percepcao',
      'pontaria',
      'luta',
      'fortitude',
      'investigacao',
      'vontade',
    ],
    selections: [{ category: 'power', name: 'golpe-pesado', rank: 1 }],
  },
  {
    campaignKey: 'two',
    name: 'Tobias Valverde',
    concept:
      'Pesquisador de arquivos ferroviários que anota tudo em cadernos de bolso.',
    origin: 'academico',
    characterClass: 'especialista',
    path: 'atirador-de-elite',
    nex: 10,
    attributes: {
      agility: 3,
      strength: 1,
      intellect: 2,
      presence: 1,
      vigor: 2,
    },
    skills: [
      'ciencia',
      'investigacao',
      'acrobacia',
      'atletismo',
      'crime',
      'furtividade',
      'percepcao',
      'pontaria',
      'reflexos',
      'tecnologia',
      'vontade',
    ],
  },
  {
    campaignKey: null,
    name: 'Selma Vilanova',
    concept: 'Restauradora de livros que escuta ecos de páginas apagadas.',
    origin: 'religioso',
    characterClass: 'ocultista',
    path: null,
    nex: 5,
    attributes: {
      agility: 1,
      strength: 1,
      intellect: 2,
      presence: 3,
      vigor: 2,
    },
    skills: [
      'religiao',
      'vontade',
      'ocultismo',
      'investigacao',
      'percepcao',
      'intuicao',
      'diplomacia',
      'medicina',
    ],
    selections: [{ category: 'ritual', name: 'detectar-ameacas', rank: 1 }],
  },
];

export const DEMO_NPCS: ReadonlyArray<
  Omit<DemoNpcInput, 'campaignId' | 'ownerUserId'> & {
    campaignKey: 'one' | 'two';
  }
> = [
  {
    campaignKey: 'one',
    name: 'Odila Vasques',
    concept: 'Zeladora do arquivo municipal e guardiã das chaves do farol.',
    npcMode: 'narrative',
  },
  {
    campaignKey: 'two',
    name: 'Vulto de Argila Fria',
    concept: 'Massa de barro úmido que imita a silhueta dos passageiros.',
    npcMode: 'threat',
    attributes: {
      agility: 1,
      strength: 4,
      intellect: 0,
      presence: 2,
      vigor: 3,
    },
    statBlock: {
      threatLevel: 40,
      hp: 45,
      defense: 14,
      fortitude: 8,
      reflex: 5,
      will: 6,
      perception: 7,
      movement: 6,
      size: 'medium',
      senses: 'Percebe vibrações no piso.',
      notes: 'Enfraquece perto de luz fria.',
      attacks: [
        {
          name: 'Golpe de argila',
          test: 'Luta +8',
          damage: '2d6+4',
          range: 'Corpo a corpo',
          critical: '20/x2',
          effect: 'Reduz o deslocamento em 3m até o próximo turno.',
        },
      ],
      resistances: [{ damageType: 'Impacto', value: 5, kind: 'resistance' }],
      abilities: [
        {
          name: 'Corpo maleável',
          description:
            'Pode atravessar frestas estreitas sem perder a forma por completo.',
          actionCost: 'Passiva',
        },
      ],
    },
  },
];

export const DEMO_MONSTERS: ReadonlyArray<
  Omit<DemoMonsterInput, 'campaignId' | 'ownerUserId'> & {
    campaignKey: 'one' | 'two';
  }
> = [
  {
    campaignKey: 'one',
    name: 'Espectro do Relógio Parado',
    description: 'Aparição presa ao último minuto de um relógio de estação.',
    data: {
      vd: 60,
      element: 'knowledge',
      creatureType: 'Aparição',
      size: 'medium',
      defense: 20,
      hp: { max: 90, bloodied: 45 },
      presenceDisturbance: {
        dt: 20,
        damageFormula: '2d8+2',
        immunityNex: 50,
      },
      senses: 'Percebe o tempo parado ao redor.',
      movement: '9m',
      resistances: 'Conhecimento 5',
      vulnerabilities: 'Energia',
      attributes: {
        agility: 2,
        strength: 1,
        intellect: 4,
        presence: 3,
        vigor: 2,
      },
      skills: [
        { slug: 'ocultismo', bonus: 12 },
        { slug: 'percepcao', bonus: 9 },
      ],
      attacks: [
        {
          id: 'atk-ponteiro',
          name: 'Ponteiro Cortante',
          attackAttribute: 'presence',
          attackBonus: 10,
          damageFormula: '2d6+4',
          criticalRange: 19,
          criticalMultiplier: 3,
          damageType: 'Conhecimento',
          notes: 'O alvo sente o tempo passar mais devagar.',
        },
      ],
      abilities: [
        {
          id: 'ab-hora-parada',
          name: 'Hora Parada',
          actionType: 'reaction',
          description: 'Reage a ataques físicos com um sino abafado.',
        },
      ],
      fearEnigma: 'Um relógio quebrado marca sempre o mesmo minuto perto dela.',
    },
  },
  {
    campaignKey: 'one',
    name: 'Criatura do Corredor Sem Portas',
    description:
      'Bestas pequenas que se movem entre paredes quando ninguém olha.',
    data: {
      vd: 40,
      element: 'fear',
      creatureType: 'Aberração',
      size: 'small',
      defense: 16,
      hp: { max: 55, bloodied: 27 },
      presenceDisturbance: {
        dt: 15,
        damageFormula: '1d8+2',
        immunityNex: 40,
      },
      senses: 'Visão no escuro.',
      movement: '12m',
      resistances: 'Medo 5',
      vulnerabilities: 'Fogo',
      attributes: {
        agility: 4,
        strength: 2,
        intellect: 1,
        presence: 2,
        vigor: 2,
      },
      skills: [
        { slug: 'furtividade', bonus: 11 },
        { slug: 'luta', bonus: 6 },
      ],
      attacks: [
        {
          id: 'atk-mordida',
          name: 'Mordida Rápida',
          attackAttribute: 'agility',
          attackBonus: 9,
          damageFormula: '1d6+3',
          criticalRange: 20,
          criticalMultiplier: 2,
          damageType: 'Perfurante',
          notes: 'Pode se esconder como ação de movimento.',
        },
      ],
      abilities: [
        {
          id: 'ab-passo-parede',
          name: 'Passo entre Paredes',
          actionType: 'movement',
          description: 'Atravessa uma parede fina uma vez por rodada.',
        },
      ],
      fearEnigma:
        'Corredores compridos demais para o prédio entregam sua presença.',
    },
  },
  {
    campaignKey: 'two',
    name: 'Guardião de Cera Negra',
    description:
      'Sentinela de cera que protege o painel de partidas da estação.',
    data: {
      vd: 80,
      element: 'death',
      creatureType: 'Constructo',
      size: 'large',
      defense: 24,
      hp: { max: 130, bloodied: 65 },
      presenceDisturbance: {
        dt: 25,
        damageFormula: '2d10+4',
        immunityNex: 60,
      },
      senses: 'Percebe calor e movimento.',
      movement: '6m',
      resistances: 'Frio 10, Perfurante 5',
      vulnerabilities: 'Fogo',
      attributes: {
        agility: 0,
        strength: 5,
        intellect: 0,
        presence: 2,
        vigor: 4,
      },
      skills: [
        { slug: 'luta', bonus: 12 },
        { slug: 'vontade', bonus: 10 },
      ],
      attacks: [
        {
          id: 'atk-machado-cera',
          name: 'Braço de Cera',
          attackAttribute: 'strength',
          attackBonus: 11,
          damageFormula: '2d8+5',
          criticalRange: 20,
          criticalMultiplier: 3,
          damageType: 'Impacto',
          notes: 'Deixa resíduos pegajosos no alvo.',
        },
      ],
      abilities: [
        {
          id: 'ab-vedacao',
          name: 'Vedação de Cera',
          actionType: 'standard',
          description: 'Fecha uma saída próxima até ser derretida ou quebrada.',
        },
      ],
      fearEnigma:
        'A cera derrete antes de tocar o chão quando o guardião desperta.',
    },
  },
];

export const DEMO_ITEMS: ReadonlyArray<
  Omit<DemoItemInput, 'campaignId' | 'ownerUserId'> & {
    campaignKey: 'one' | 'two';
  }
> = [
  {
    campaignKey: 'one',
    name: 'Lâmina de Sinalização',
    description: 'Faca curta usada para abrir caixas e marcar caminhos.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'weapon',
      category: 1,
      weapon: {
        proficiency: 'Armas simples',
        grip: 'Uma mão',
        range: 'Corpo a corpo',
        damageFormula: '1d8+2',
        damageType: 'Cortante',
        criticalThreshold: 20,
        criticalMultiplier: 2,
      },
      effects: [
        {
          name: 'Marca refletora',
          summary:
            'Reflete luz fraca e deixa um rastro visível por alguns minutos.',
        },
      ],
      notes: 'Cabo envolto em fita clara para não se perder no escuro.',
    },
  },
  {
    campaignKey: 'one',
    name: 'Casaco de Lona Reforçada',
    description:
      'Casaco impermeável com placas discretas costuradas por dentro.',
    space: 2,
    data: {
      schemaVersion: 1,
      equipmentType: 'protection',
      category: 2,
      protection: {
        defenseBonus: 2,
        penalty: 0,
        notes: 'Protege contra rasgos e frio sem limitar os braços.',
      },
      effects: [
        {
          name: 'Forro térmico',
          summary: 'Mantém o portador aquecido em ambientes úmidos.',
        },
      ],
      notes: 'Costuras reforçadas nos ombros e nos cotovelos.',
    },
  },
  {
    campaignKey: 'one',
    name: 'Kit de Primeiros Socorros',
    description:
      'Bolsa compacta com bandagens, antisséptico e tesoura sem ponta.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'general',
      category: 1,
      effects: [
        {
          name: 'Primeiros cuidados',
          summary:
            'Fornece os suprimentos básicos para estabilizar um ferimento.',
        },
      ],
      notes: 'Conferir a validade dos itens após cada missão.',
    },
  },
  {
    campaignKey: 'two',
    name: 'Relógio de Agulha Invertida',
    description: 'Relógio de pulso cuja agulha dos segundos gira para trás.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'paranormal',
      category: 4,
      paranormal: {
        element: 'energy',
        costPe: 4,
        activation: 'Ação padrão',
        sideEffect:
          'A agulha gira ao contrário e o portador sente frio no pulso.',
      },
      effects: [
        {
          name: 'Pulso alterado',
          summary: 'Avisa quando uma fonte de energia próxima oscila.',
        },
      ],
      notes: 'Não funciona perto de imãs fortes.',
    },
  },
  {
    campaignKey: 'two',
    name: 'Munição de Fósforo Frio',
    description: 'Cartuchos com ponta fosforescente que brilha sem calor.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'ammunition',
      category: 0,
      effects: [
        {
          name: 'Rastro luminoso',
          summary: 'Marca brevemente o ponto de impacto com luz pálida.',
        },
      ],
      notes: 'Pacote com dez unidades.',
    },
  },
  {
    campaignKey: 'two',
    name: 'Bússola de Latão Cego',
    description: 'Bússola antiga cuja agulha aponta para lugares sem norte.',
    space: 1,
    data: {
      schemaVersion: 1,
      equipmentType: 'accessory',
      category: 2,
      effects: [
        {
          name: 'Orientação incerta',
          summary: 'Vibra de leve quando o portador muda de direção.',
        },
      ],
      notes: 'A tampa traz arranhões que parecem mapas incompletos.',
    },
  },
];

export const DEMO_CLUES: ReadonlyArray<
  Omit<DemoClueInput, 'campaignId'> & {
    campaignKey: 'one' | 'two';
    publishToBoard?: boolean;
  }
> = [
  {
    campaignKey: 'one',
    gmLabel: 'Bilhete na Portaria',
    title: 'Aviso do Zelador',
    privateNotes: 'Entregar ao grupo depois da primeira visita ao farol.',
    style: 'handwritten-letter',
    text: 'Não use o elevador depois que as luzes do corredor apagarem.',
    publishToBoard: true,
  },
  {
    campaignKey: 'one',
    gmLabel: 'Registro da Caixa D’Água',
    title: 'Manutenção Interrompida',
    privateNotes: 'Pista sobre a última visita técnica ao farol.',
    style: 'typewritten-report',
    text: 'A bomba foi desligada às 23h40 e religada sem registro de responsável.',
  },
  {
    campaignKey: 'two',
    gmLabel: 'Recorte do Bairro',
    title: 'Queda de Energia na Rua das Flores',
    privateNotes: 'Pista inicial do segundo caso.',
    style: 'newspaper-clipping',
    text: 'Moradores relatam um anúncio de trem vindo da estação abandonada.',
  },
];

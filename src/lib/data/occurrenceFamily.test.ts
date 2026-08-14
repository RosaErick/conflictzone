import { describe, expect, it } from 'vitest';
import { FAMILIES, FAMILY_LABELS, familyOf, type OccurrenceFamily } from './occurrenceFamily';

/**
 * Os 18 tipos que a API devolve hoje, com a família esperada de cada um.
 * Escrito com a grafia exata do backend — é a tabela que se confere contra o
 * dataset quando alguém desconfia de uma classificação.
 */
const DATASET: Record<string, OccurrenceFamily> = {
	'Ação policial': 'policia',
	'Operação policial': 'policia',
	Disputa: 'confronto',
	Briga: 'confronto',
	'Ataque a civis': 'confronto',
	'Homicidio/Tentativa': 'confronto',
	'Tentativa/Roubo': 'roubo',
	'Tentativa/Roubo a banco': 'roubo',
	'Tentativa/Roubo de cargas': 'roubo',
	Arrastão: 'roubo',
	'Tiros a esmo': 'balaPerdida',
	'Disparo Acidental': 'balaPerdida',
	'Não identificado': 'outros',
	Outro: 'outros',
	'Rebelião/Fuga de presos': 'outros',
	'Sequestro/Cárcere Privado': 'outros',
	Suicídio: 'outros',
	Tortura: 'outros'
};

describe('familyOf', () => {
	it('classifica os 18 tipos do dataset na família certa', () => {
		expect(Object.keys(DATASET)).toHaveLength(18);
		for (const [type, family] of Object.entries(DATASET)) {
			expect(familyOf(type), type).toBe(family);
		}
	});

	it('cobre as cinco famílias — nenhuma fica sem tipo real', () => {
		expect(new Set(Object.values(DATASET))).toEqual(new Set(FAMILIES));
	});

	it('tipo desconhecido cai em outros em vez de quebrar', () => {
		// A API pode ganhar um tipo novo a qualquer momento; o mapa não pode
		// ficar sem ícone por causa disso.
		expect(familyOf('Ataque com drone')).toBe('outros');
		expect(familyOf('')).toBe('outros');
		expect(familyOf('   ')).toBe('outros');
	});

	it('tolera variação de caixa', () => {
		expect(familyOf('AÇÃO POLICIAL')).toBe('policia');
		expect(familyOf('tiros a esmo')).toBe('balaPerdida');
		expect(familyOf('disparo acidental')).toBe('balaPerdida');
	});

	it('tolera falta (ou sobra) de acento', () => {
		expect(familyOf('Acao policial')).toBe('policia');
		expect(familyOf('Operacao policial')).toBe('policia');
		expect(familyOf('Arrastao')).toBe('roubo');
		// O backend escreve `Homicidio` sem acento; se um dia acentuar, continua
		// caindo no mesmo lugar.
		expect(familyOf('Homicídio/Tentativa')).toBe('confronto');
		expect(familyOf('Rebeliao/Fuga de presos')).toBe('outros');
	});

	it('tolera espaço sobrando', () => {
		expect(familyOf('  Briga  ')).toBe('confronto');
		expect(familyOf('Tentativa/Roubo  de   cargas')).toBe('roubo');
	});
});

describe('FAMILIES e FAMILY_LABELS', () => {
	it('a ordem é fixa e termina em outros', () => {
		expect(FAMILIES).toEqual(['policia', 'confronto', 'roubo', 'balaPerdida', 'outros']);
	});

	it('toda família tem rótulo PT-BR e nenhum rótulo se repete', () => {
		const labels = FAMILIES.map((family) => FAMILY_LABELS[family]);
		expect(labels.every((label) => label.length > 0)).toBe(true);
		expect(new Set(labels).size).toBe(FAMILIES.length);
	});
});

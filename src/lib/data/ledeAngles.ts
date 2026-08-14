import type { Lede } from '$lib/data/lede';
import type { StatsResponse } from '$lib/data/api-types';

/**
 * Os "ângulos" do lede: várias leituras do MESMO recorte, para a manchete
 * alternar em vez de dizer uma coisa só.
 *
 * ## O que muda e o que não muda
 *
 * A estrutura e a geração do lede continuam iguais — `buildLede` segue sendo a
 * função pura que decide o que pode ser afirmado e o que tem que calar. Este
 * módulo **não inventa afirmação nova**: ele só monta ângulos adicionais a
 * partir de números que já vieram de `/stats/`, e cada ângulo carrega os mesmos
 * pisos editoriais (ADR-011). Ângulo sem base não entra na lista; ele não vira
 * "dado indisponível" piscando na tela.
 *
 * O primeiro ângulo é SEMPRE o lede canônico (magnitude + variação +
 * concentração). Se nada mais se sustentar, a lista tem um item só e a rotação
 * simplesmente não acontece — que é o comportamento honesto para um recorte
 * pobre.
 */

/** Um ângulo é a frase quebrada em partes, como o `Lede` já era. */
export interface LedeAngle {
	/** Identidade estável — serve de chave de lista e de rótulo de depuração. */
	id: 'principal' | 'mortes' | 'feridos' | 'policia' | 'concentracao';
	/** Sempre a mesma abertura: a contagem e o período. */
	magnitude: Lede['magnitude'];
	/** O complemento que muda a cada ângulo. Partes, não string montada. */
	tail:
		| { kind: 'variacao'; percent: number; direction: 'acima' | 'abaixo' }
		| { kind: 'mortes'; count: number }
		| { kind: 'feridos'; count: number }
		| { kind: 'policia'; percent: number }
		| { kind: 'concentracao'; neighborhood: string; share: number };
}

export interface AnglesInput {
	lede: Lede | null;
	stats: StatsResponse | null | undefined;
}

/**
 * Pisos por ângulo.
 *
 * Mesma lógica dos pisos do lede: número pequeno demais vira ruído apresentado
 * como achado. "1 morte no período" é um fato, mas como MANCHETE ROTATIVA vira
 * dramatização — então um ângulo de vítimas só entra com massa mínima.
 */
export const MIN_DEATHS_FOR_ANGLE = 5;
export const MIN_INJURIES_FOR_ANGLE = 5;
/** Presença policial só vira ângulo quando é notável, não quando é banal. */
export const MIN_POLICE_SHARE_FOR_ANGLE = 25;

/**
 * Monta os ângulos disponíveis para este recorte.
 *
 * Devolve `[]` quando não há lede — silêncio continua sendo silêncio, e o
 * componente não renderiza nada (AC-7, AC-8). Recorte vazio devolve o ângulo
 * principal apenas, porque "nenhuma ocorrência" não tem desdobramento.
 */
export function buildAngles({ lede, stats }: AnglesInput): LedeAngle[] {
	if (!lede) return [];

	const principal: LedeAngle | null = lede.variation
		? {
				id: 'principal',
				magnitude: lede.magnitude,
				tail: {
					kind: 'variacao',
					percent: lede.variation.percent,
					direction: lede.variation.direction
				}
			}
		: null;

	// Sem variação (recorte sem período anterior, ou abaixo do piso), a
	// concentração assume o papel de abertura quando existe.
	const concentracao: LedeAngle | null = lede.concentration
		? {
				id: 'concentracao',
				magnitude: lede.magnitude,
				tail: {
					kind: 'concentracao',
					neighborhood: lede.concentration.neighborhood,
					share: lede.concentration.share
				}
			}
		: null;

	if (lede.empty || !stats) {
		// Recorte vazio: só a magnitude, e o componente já sabe dizer isso.
		return principal ? [principal] : [];
	}

	const angles: LedeAngle[] = [];
	if (principal) angles.push(principal);

	if (stats.totalFatalities >= MIN_DEATHS_FOR_ANGLE) {
		angles.push({
			id: 'mortes',
			magnitude: lede.magnitude,
			tail: { kind: 'mortes', count: stats.totalFatalities }
		});
	}

	if (stats.totalInjuries >= MIN_INJURIES_FOR_ANGLE) {
		angles.push({
			id: 'feridos',
			magnitude: lede.magnitude,
			tail: { kind: 'feridos', count: stats.totalInjuries }
		});
	}

	if (stats.policeInvolvedPercentage >= MIN_POLICE_SHARE_FOR_ANGLE) {
		angles.push({
			id: 'policia',
			magnitude: lede.magnitude,
			tail: { kind: 'policia', percent: stats.policeInvolvedPercentage }
		});
	}

	if (concentracao) angles.push(concentracao);

	// Nenhum ângulo se sustentou (nem variação, nem vítimas, nem concentração):
	// devolve a magnitude sozinha, para a frase existir sem rotação.
	if (angles.length === 0 && lede.magnitude.count > 0) {
		return [];
	}

	return angles;
}

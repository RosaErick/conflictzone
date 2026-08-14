/**
 * Família de uma ocorrência — o agrupamento editorial dos tipos que a API
 * devolve, usado para dar **forma** à marca do mapa.
 *
 * O mapa carrega dois canais independentes na mesma marca:
 *
 * - **FORMA** diz *o que houve* (esta família).
 * - **COR** diz *quão grave* (`SEVERITY`, em `lib/viz/colors.ts`).
 *
 * Separar os dois é o que faz a leitura sobreviver ao daltonismo e ao preto e
 * branco: quem não distingue o vermelho do âmbar continua vendo escudo, X,
 * seta, faísca ou círculo (mesmo princípio da ADR-014, que já separou
 * agrupamento de ocorrência por forma e não por cor).
 *
 * Cinco famílias, e não dezoito tipos: silhueta não escala. A ~16 px o olho
 * distingue meia dúzia de formas geométricas — dezoito pictogramas viram todos
 * a mesma mancha. O corte é editorial, não estatístico.
 *
 * Módulo puro (`lib/data/*`): sem framework, sem DOM, sem fetch.
 */

/** As cinco famílias. Chave estável — vira id de ícone e vai para a legenda. */
export type OccurrenceFamily = 'policia' | 'confronto' | 'roubo' | 'balaPerdida' | 'outros';

/**
 * Ordem fixa das famílias — é a ordem da legenda e a ordem em que os ícones
 * são gerados. Fixa pelo mesmo motivo que os slots categóricos são fixos
 * (ADR-004): um filtro que remove uma família não pode reordenar as outras.
 *
 * Do mais específico para o mais genérico, com `outros` sempre por último, que
 * é onde o leitor espera o balde de sobra.
 */
export const FAMILIES = ['policia', 'confronto', 'roubo', 'balaPerdida', 'outros'] as const;

/** Rótulo PT-BR de cada família — o texto que a legenda mostra ao lado da forma. */
export const FAMILY_LABELS: Record<OccurrenceFamily, string> = {
	policia: 'Ação policial',
	confronto: 'Confronto',
	roubo: 'Roubo',
	balaPerdida: 'Bala perdida',
	outros: 'Outros'
};

/**
 * Os 18 tipos que o dataset tem hoje, mapeados na família.
 *
 * Escrito com o texto exato da API para a tabela ser conferível linha a linha
 * contra o backend; a chave do `Map` é a forma normalizada (ver `normalize`),
 * então caixa e acento não importam na consulta.
 */
const TYPE_TO_FAMILY: readonly (readonly [string, OccurrenceFamily])[] = [
	// Ação do Estado — quem atirou foi a polícia, em serviço.
	['Ação policial', 'policia'],
	['Operação policial', 'policia'],

	// Violência dirigida entre partes — há um alvo.
	['Disputa', 'confronto'],
	['Briga', 'confronto'],
	['Ataque a civis', 'confronto'],
	['Homicidio/Tentativa', 'confronto'],

	// Patrimonial — o tiro é meio, não fim.
	['Tentativa/Roubo', 'roubo'],
	['Tentativa/Roubo a banco', 'roubo'],
	['Tentativa/Roubo de cargas', 'roubo'],
	['Arrastão', 'roubo'],

	// Tiro sem alvo definido — a categoria que mais atinge quem passava por ali.
	['Tiros a esmo', 'balaPerdida'],
	['Disparo Acidental', 'balaPerdida'],

	// O resto. Explícito e não implícito: se um destes ganhar volume editorial,
	// ele sai daqui para uma família própria, e a mudança fica visível no diff.
	['Não identificado', 'outros'],
	['Outro', 'outros'],
	['Rebelião/Fuga de presos', 'outros'],
	['Sequestro/Cárcere Privado', 'outros'],
	['Suicídio', 'outros'],
	['Tortura', 'outros']
];

/**
 * Forma de comparação: sem acento, sem caixa, sem espaço sobrando.
 *
 * A API escreve `Homicidio/Tentativa` sem acento e `Disparo Acidental` com
 * maiúscula no meio — normalizar é mais barato do que apostar que a grafia não
 * muda.
 */
function normalize(type: string): string {
	return type
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

const BY_NORMALIZED_TYPE = new Map<string, OccurrenceFamily>(
	TYPE_TO_FAMILY.map(([type, family]) => [normalize(type), family])
);

/**
 * Família de um tipo de ocorrência. **Tolerante de propósito**: caixa e acento
 * não importam, e tipo desconhecido cai em `outros`.
 *
 * Cair em `outros` não é preguiça — é requisito. A API pode ganhar um tipo novo
 * a qualquer momento, e o mapa não pode ficar sem ícone (ou pior, quebrar) por
 * causa de um rótulo que este arquivo ainda não viu. Tipo novo aparece como
 * círculo até alguém decidir onde ele mora.
 */
export function familyOf(type: string): OccurrenceFamily {
	if (!type) return 'outros';
	return BY_NORMALIZED_TYPE.get(normalize(type)) ?? 'outros';
}

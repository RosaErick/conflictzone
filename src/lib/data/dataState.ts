/**
 * Classificação pura do "estado do dado" para os painéis do dashboard.
 *
 * O contrato da API é lei: o front só formata e visualiza. Aqui traduzimos o
 * par (erro, vazio) num dos casos honestos que a UI sabe desenhar. Nunca
 * mostramos "0" como dado real quando na verdade houve erro — o caso
 * `empty` só vale quando a requisição foi bem-sucedida e voltou vazia.
 *
 * Puro (sem React/fetch): toda a decisão mora aqui, testável em isolamento.
 *
 * Inclui também a política de retry (T4.1/T4.3): qual erro é determinístico
 * (não adianta re-tentar — 4xx e o 503 "data is stale") versus transitório
 * (rede/timeout/5xx genérico, que merece 1 retry). Mantida aqui, pura, para
 * ser testável e reaproveitada nos defaults do `QueryClient`.
 */
import { ApiClientError } from '$lib/api/client';

export type DataStateKind = 'loading' | 'error' | 'stale' | 'empty' | 'ready';

export interface DataStateInput {
  isLoading: boolean;
  /** Erro da query (React Query) — qualquer `unknown`. */
  error?: unknown;
  /** Há dados para exibir? (ex.: `rows.length > 0`). */
  hasData: boolean;
}

/**
 * O backend devolve 503 com `{ error: "...stale..." }` quando os dados estão
 * velhos (ver docs/api-integration F007/F008). Reconhecemos esse caso para
 * separá-lo de "API fora do ar".
 */
export function isStaleError(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) return false;
  if (error.status !== 503) return false;
  // Mensagem do backend costuma conter "stale"; mas um 503 já basta para tratar
  // como "desatualizado/indisponível temporário" em vez de erro genérico.
  return true;
}

/** True para falha de rede/timeout/servidor que não seja o 503 de staleness. */
export function isHardError(error: unknown): boolean {
  return Boolean(error) && !isStaleError(error);
}

/**
 * Erro determinístico: re-tentar não muda o resultado. Cobre os 4xx (cliente
 * errou a requisição — ex.: 400 param inválido, 404 endpoint inexistente) e o
 * 503 "data is stale" do backend (o dado não fica fresco por insistir; o estado
 * correto é "desatualizado", não um spinner que demora e depois zera).
 *
 * Erros transitórios (rede/timeout/0/5xx que não seja 503) NÃO entram aqui —
 * esses merecem um retry.
 */
export function isNonRetriableError(error: unknown): boolean {
  if (!(error instanceof ApiClientError)) return false;
  if (error.status === 503) return true; // staleness: estado, não falha transitória
  return error.status >= 400 && error.status < 500; // 4xx determinístico
}

/**
 * Política central de retry para o `QueryClient` (T4.1/T4.3). Um único retry
 * para erros transitórios; zero para erros determinísticos (4xx/503). Health
 * tem `retry: false` no próprio hook (não passa por aqui).
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isNonRetriableError(error)) return false;
  return failureCount < 1; // 1 retry para falhas transitórias
}

/**
 * Resolve o estado a desenhar. Ordem de prioridade:
 *   loading → stale (503) → error (rede/5xx) → empty (200 sem linhas) → ready.
 */
export function resolveDataState({
  isLoading,
  error,
  hasData,
}: DataStateInput): DataStateKind {
  if (isLoading) return 'loading';
  if (isStaleError(error)) return 'stale';
  if (error) return 'error';
  if (!hasData) return 'empty';
  return 'ready';
}

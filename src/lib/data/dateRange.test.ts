import { describe, it, expect } from 'vitest';
import {
  DATE_PLACEHOLDER,
  MIN_DATE,
  MONTH_NAMES,
  PRESETS,
  WEEKDAY_NAMES_SHORT,
  applyPreset,
  clampDate,
  formatDate,
  formatDateLong,
  formatDateShort,
  formatMonthYear,
  formatRangeLabel,
  formatRangeSummary,
  isComplete,
  isInvalidInput,
  isWithinBounds,
  maskDateInput,
  monthGrid,
  normalizeRange,
  orderRange,
  parseInput,
  parseLocalDate,
  yearOptions,
  type DatePreset
} from './dateRange';

/** yyyy-MM-dd a partir dos componentes locais — nunca `toISOString` (é UTC). */
function ymd(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Teto fixo para os testes — nada aqui depende do relógio da máquina. */
const TODAY = new Date(2025, 4, 15); // 15/05/2025

// ---------------------------------------------------------------------------

describe('AC-1 — data digitada é aceita', () => {
  it('AC-1: data completa em dd/mm/aaaa vira Date', () => {
    const parsed = parseInput('15/03/2024', MIN_DATE, TODAY);
    expect(parsed).not.toBeNull();
    expect(ymd(parsed!)).toBe('2024-03-15');
  });

  it('AC-1: parse é local — não desloca o dia por fuso', () => {
    // `new Date("2024-03-15")` seria UTC e viraria 14/03 a oeste de Greenwich.
    const parsed = parseLocalDate('15/03/2024')!;
    expect(parsed.getFullYear()).toBe(2024);
    expect(parsed.getMonth()).toBe(2);
    expect(parsed.getDate()).toBe(15);
    expect(parsed.getHours()).toBe(0);
  });

  it('AC-1: a máscara monta dd/mm/aaaa a partir dos dígitos', () => {
    expect(maskDateInput('15032024')).toBe('15/03/2024');
    expect(maskDateInput('15')).toBe('15');
    expect(maskDateInput('1503')).toBe('15/03');
    expect(maskDateInput('15/03/2024999')).toBe('15/03/2024'); // trunca em 8 dígitos
    expect(maskDateInput('a1b5c0')).toBe('15/0'); // ignora o que não é dígito
  });

  it('AC-1: aceita o próprio piso e o próprio teto (limites inclusivos)', () => {
    expect(parseInput('01/01/2020', MIN_DATE, TODAY)).not.toBeNull();
    expect(parseInput('15/05/2025', MIN_DATE, TODAY)).not.toBeNull();
  });
});

describe('AC-2 — data digitada inválida não vira período', () => {
  it('AC-2: dia que não existe no mês é rejeitado', () => {
    // O construtor de Date rolaria 31/02 para 03/03 em silêncio.
    expect(parseInput('31/02/2025', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('31/04/2025', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('30/02/2024', MIN_DATE, TODAY)).toBeNull();
  });

  it('AC-2: 29/02 só passa em ano bissexto', () => {
    expect(parseInput('29/02/2024', MIN_DATE, TODAY)).not.toBeNull();
    expect(parseInput('29/02/2025', MIN_DATE, TODAY)).toBeNull();
  });

  it('AC-2: mês fora de 1..12 é rejeitado', () => {
    expect(parseInput('01/13/2024', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('01/00/2024', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('00/01/2024', MIN_DATE, TODAY)).toBeNull();
  });

  it('AC-2: texto incompleto ou fora do formato não vira data', () => {
    expect(parseInput('15/03/202', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('15/03', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('ontem', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('2024-03-15', MIN_DATE, TODAY)).toBeNull();
  });

  it('AC-2: só o texto completo e impossível é sinalizado como erro', () => {
    expect(isComplete('15/03/2024')).toBe(true);
    expect(isComplete('15/03/20')).toBe(false);

    // Vazio e em digitação não acusam — acusar enquanto se digita é ruído.
    expect(isInvalidInput('', MIN_DATE, TODAY)).toBe(false);
    expect(isInvalidInput('15/03', MIN_DATE, TODAY)).toBe(false);
    expect(isInvalidInput('31/02/2025', MIN_DATE, TODAY)).toBe(true);
    expect(isInvalidInput('15/03/2024', MIN_DATE, TODAY)).toBe(false);
  });

  it('AC-2: entrada inválida não altera o período', () => {
    const current = { start: new Date(2024, 0, 1), end: new Date(2024, 0, 31) };
    const typed = parseInput('31/02/2025', MIN_DATE, TODAY);
    // O componente só emite quando o parse devolve data; `null` mantém tudo.
    const next = typed ? { ...current, start: typed } : current;
    expect(next).toBe(current);
  });
});

describe('AC-3 — piso do dataset é duro', () => {
  it('AC-3: piso do dataset é 01/01/2020', () => {
    expect(ymd(MIN_DATE)).toBe('2020-01-01');
  });

  it('AC-3: data digitada antes do piso é rejeitada', () => {
    expect(parseInput('31/12/2019', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('01/06/1999', MIN_DATE, TODAY)).toBeNull();
    expect(isWithinBounds(new Date(2019, 11, 31), MIN_DATE, TODAY)).toBe(false);
  });

  it('AC-3: data escolhida antes do piso é presa ao piso', () => {
    expect(ymd(clampDate(new Date(2018, 5, 10), MIN_DATE, TODAY))).toBe('2020-01-01');
    const range = normalizeRange(
      { start: new Date(2015, 0, 1), end: new Date(2024, 0, 31) },
      MIN_DATE,
      TODAY
    );
    expect(ymd(range.start!)).toBe('2020-01-01');
  });

  it('AC-3: nenhuma célula do calendário antes do piso é selecionável', () => {
    const dezembro2019 = monthGrid(2019, 11, MIN_DATE, TODAY);
    expect(dezembro2019.filter((c) => c.inMonth).every((c) => c.disabled)).toBe(true);

    const janeiro2020 = monthGrid(2020, 0, MIN_DATE, TODAY);
    expect(janeiro2020.find((c) => c.inMonth && c.date.getDate() === 1)!.disabled).toBe(false);
  });

  it('AC-3: o seletor de ano não oferece nada antes de 2020', () => {
    const anos = yearOptions(MIN_DATE, TODAY);
    expect(anos[0]).toBe(2020);
    expect(anos.at(-1)).toBe(2025);
  });
});

describe('AC-4 — teto é hoje', () => {
  it('AC-4: data digitada no futuro é rejeitada', () => {
    expect(parseInput('16/05/2025', MIN_DATE, TODAY)).toBeNull();
    expect(parseInput('01/01/2030', MIN_DATE, TODAY)).toBeNull();
    expect(isWithinBounds(new Date(2025, 4, 16), MIN_DATE, TODAY)).toBe(false);
  });

  it('AC-4: data escolhida no futuro é presa a hoje', () => {
    expect(ymd(clampDate(new Date(2030, 0, 1), MIN_DATE, TODAY))).toBe('2025-05-15');
  });

  it('AC-4: o teto é por dia, não por instante', () => {
    // `getMaxDate()` devolve "agora"; hoje às 23h não pode ser "futuro".
    const agora = new Date(2025, 4, 15, 14, 32, 7);
    expect(isWithinBounds(new Date(2025, 4, 15, 23, 59), MIN_DATE, agora)).toBe(true);
    expect(parseInput('15/05/2025', MIN_DATE, agora)).not.toBeNull();
    expect(ymd(clampDate(new Date(2025, 4, 15, 23, 59), MIN_DATE, agora))).toBe('2025-05-15');
  });

  it('AC-4: dias futuros do mês corrente não são selecionáveis', () => {
    const maio2025 = monthGrid(2025, 4, MIN_DATE, TODAY);
    const dia16 = maio2025.find((c) => c.inMonth && c.date.getDate() === 16)!;
    const dia15 = maio2025.find((c) => c.inMonth && c.date.getDate() === 15)!;
    expect(dia16.disabled).toBe(true);
    expect(dia15.disabled).toBe(false);
  });
});

describe('AC-5 — início depois do fim é resolvido', () => {
  it('AC-5: início posterior ao fim é trocado, sem estado invertido', () => {
    const range = orderRange({ start: new Date(2024, 5, 30), end: new Date(2024, 0, 10) });
    expect(ymd(range.start!)).toBe('2024-01-10');
    expect(ymd(range.end!)).toBe('2024-06-30');
  });

  it('AC-5: intervalo já ordenado passa intacto', () => {
    const start = new Date(2024, 0, 10);
    const end = new Date(2024, 5, 30);
    const range = orderRange({ start, end });
    expect(range.start).toBe(start);
    expect(range.end).toBe(end);
  });

  it('AC-5: lado aberto não é reordenado nem inventado', () => {
    expect(orderRange({ start: new Date(2024, 0, 10), end: undefined }).end).toBeUndefined();
    expect(orderRange({ start: undefined, end: new Date(2024, 0, 10) }).start).toBeUndefined();
    expect(orderRange({ start: undefined, end: undefined })).toEqual({
      start: undefined,
      end: undefined
    });
  });

  it('AC-5: normalizeRange prende e ordena na mesma passada', () => {
    const range = normalizeRange(
      { start: new Date(2030, 0, 1), end: new Date(2015, 0, 1) },
      MIN_DATE,
      TODAY
    );
    expect(ymd(range.start!)).toBe('2020-01-01');
    expect(ymd(range.end!)).toBe('2025-05-15');
    expect(range.start!.getTime()).toBeLessThanOrEqual(range.end!.getTime());
  });
});

describe('AC-6 — presets produzem o intervalo nomeado', () => {
  // Expectativa por id. O teste de cobertura abaixo falha se um preset novo
  // entrar na tabela sem entrar aqui — é o que faz a tabela se auto-cobrir.
  const expected: Record<string, { label: string; start: string; end: string }> = {
    '7d': { label: 'Últimos 7 dias', start: '2025-05-09', end: '2025-05-15' },
    '30d': { label: 'Últimos 30 dias', start: '2025-04-16', end: '2025-05-15' },
    '90d': { label: 'Últimos 90 dias', start: '2025-02-15', end: '2025-05-15' },
    ytd: { label: 'Este ano', start: '2025-01-01', end: '2025-05-15' },
    lastYear: { label: 'Ano passado', start: '2024-01-01', end: '2024-12-31' },
    since2020: { label: 'Desde 2020', start: '2020-01-01', end: '2025-05-15' }
  };

  it('AC-6: todo preset da tabela tem expectativa declarada', () => {
    expect(PRESETS.map((p) => p.id).sort()).toEqual(Object.keys(expected).sort());
  });

  it.each(PRESETS.map((preset) => [preset.id, preset] as [string, DatePreset]))(
    'AC-6: preset %s produz o intervalo do rótulo',
    (id, preset) => {
      const range = applyPreset(preset, TODAY, MIN_DATE, TODAY);
      expect(preset.label).toBe(expected[id].label);
      expect(ymd(range.start!)).toBe(expected[id].start);
      expect(ymd(range.end!)).toBe(expected[id].end);
    }
  );

  it.each(PRESETS.map((preset) => [preset.id, preset] as [string, DatePreset]))(
    'AC-6: preset %s respeita piso, teto e ordem',
    (_id, preset) => {
      const range = applyPreset(preset, TODAY, MIN_DATE, TODAY);
      expect(isWithinBounds(range.start!, MIN_DATE, TODAY)).toBe(true);
      expect(isWithinBounds(range.end!, MIN_DATE, TODAY)).toBe(true);
      expect(range.start!.getTime()).toBeLessThanOrEqual(range.end!.getTime());
    }
  );

  it.each(PRESETS.map((preset) => [preset.id, preset] as [string, DatePreset]))(
    'AC-6: preset %s continua válido com hoje colado no piso',
    (_id, preset) => {
      // 10/03/2020: "90 dias" e "ano passado" caem antes do dataset existir.
      const cedo = new Date(2020, 2, 10);
      const range = applyPreset(preset, cedo, MIN_DATE, cedo);
      expect(isWithinBounds(range.start!, MIN_DATE, cedo)).toBe(true);
      expect(isWithinBounds(range.end!, MIN_DATE, cedo)).toBe(true);
      expect(range.start!.getTime()).toBeLessThanOrEqual(range.end!.getTime());
    }
  );

  it('AC-6: contagem de dias é inclusiva (7 dias = hoje + 6)', () => {
    const sete = applyPreset(PRESETS.find((p) => p.id === '7d')!, TODAY, MIN_DATE, TODAY);
    const dias =
      Math.round((sete.end!.getTime() - sete.start!.getTime()) / 86_400_000) + 1;
    expect(dias).toBe(7);
  });
});

describe('AC-8 — datas em PT-BR', () => {
  it('AC-8: data exibida usa dd/mm/aaaa', () => {
    expect(formatDate(new Date(2025, 4, 3))).toBe('03/05/2025');
    expect(formatDateShort(new Date(2025, 4, 3))).toBe('03/05/25');
    expect(DATE_PLACEHOLDER).toBe('dd/mm/aaaa');
  });

  it('AC-8: nomes de mês em PT-BR', () => {
    expect(MONTH_NAMES).toHaveLength(12);
    expect(MONTH_NAMES[0]).toBe('janeiro');
    expect(MONTH_NAMES[4]).toBe('maio');
    expect(MONTH_NAMES[11]).toBe('dezembro');
    expect(formatMonthYear(2025, 4)).toBe('maio de 2025');
    expect(formatDateLong(new Date(2025, 4, 3))).toBe('03 mai 2025');
  });

  it('AC-8: nomes de dia da semana em PT-BR, domingo primeiro', () => {
    expect(WEEKDAY_NAMES_SHORT).toHaveLength(7);
    expect(WEEKDAY_NAMES_SHORT[0]).toBe('dom');
    expect(WEEKDAY_NAMES_SHORT[1]).toBe('seg');
    expect(WEEKDAY_NAMES_SHORT[6]).toBe('sáb');
  });

  it('AC-8: rótulo e resumo do recorte são PT-BR e nunca ficam vazios', () => {
    const range = { start: new Date(2025, 4, 3), end: new Date(2025, 4, 10) };
    expect(formatRangeLabel(range)).toBe('03/05/25 – 10/05/25');
    expect(formatRangeSummary(range)).toBe('03 mai 2025 – 10 mai 2025');
    expect(formatRangeLabel({ start: undefined, end: undefined })).toBe('Período');
    expect(formatRangeSummary({ start: undefined, end: undefined })).toBe(
      'Nenhum período selecionado'
    );
    expect(formatRangeSummary({ start: range.start, end: undefined })).toBe(
      'Selecione a data final'
    );
  });
});

describe('grade do calendário', () => {
  it('a grade tem 6 semanas fixas e começa no domingo', () => {
    const grade = monthGrid(2025, 4, MIN_DATE, TODAY);
    expect(grade).toHaveLength(42);
    expect(grade[0].date.getDay()).toBe(0);
    // 01/05/2025 é quinta; a grade abre em 27/04.
    expect(ymd(grade[0].date)).toBe('2025-04-27');
    expect(grade[0].inMonth).toBe(false);
    expect(grade.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it('a grade de fevereiro bissexto tem 29 dias no mês', () => {
    expect(monthGrid(2024, 1, MIN_DATE, TODAY).filter((c) => c.inMonth)).toHaveLength(29);
  });
});

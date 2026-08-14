<script lang="ts">
	import { base } from '$app/paths';
</script>

<svelte:head>
	<title>Sobre — Conflict Zone</title>
	<meta
		name="description"
		content="Metodologia, escopo e limites dos dados de violência armada no Rio de Janeiro exibidos pelo Conflict Zone."
	/>
</svelte:head>

<main class="mx-auto max-w-2xl px-6 py-12">
	<h1 class="font-serif text-3xl">Sobre</h1>

	<section class="mt-8">
		<h2 class="font-serif text-xl">O que é</h2>
		<p class="text-ink-muted mt-2">
			Uma leitura das ocorrências de violência armada registradas no Rio de Janeiro pelo
			<a href="https://fogocruzado.org.br" target="_blank" rel="noopener noreferrer">
				Instituto Fogo Cruzado</a
			>. O site não produz dado próprio: ele lê, formata e visualiza o que a ConflictZone API
			devolve.
		</p>
	</section>

	<section class="mt-8">
		<h2 class="font-serif text-xl">Escopo</h2>
		<p class="text-ink-muted mt-2">
			Apenas o Rio de Janeiro, e apenas de 2020 em diante. O Instituto Fogo Cruzado também cobre
			outras regiões; este site não. É uma decisão de escopo, não uma limitação técnica temporária.
		</p>
	</section>

	<section class="mt-8">
		<h2 class="font-serif text-xl">O que conta como fatalidade e ferido</h2>
		<p class="text-ink-muted mt-2">
			Vítimas humanas. Uma ocorrência pode ter zero vítimas — um disparo registrado sem pessoa
			atingida continua sendo uma ocorrência.
		</p>
	</section>

	<section class="mt-8">
		<h2 class="font-serif text-xl">Frescor</h2>
		<p class="text-ink-muted mt-2">
			A ingestão não é contínua. O rodapé de cada página mostra há quanto tempo o banco foi
			atualizado pela última vez, e o site avisa quando o dado está velho em vez de apresentá-lo
			como atual.
		</p>
	</section>

	<section class="mt-8">
		<h2 class="font-serif text-xl">Limites que valem saber</h2>
		<ul class="text-ink-muted mt-2 list-disc space-y-2 pl-5">
			<li>
				Ausência de registro não é ausência de evento. O dado reflete o que foi reportado e
				verificado, não a totalidade do que aconteceu.
			</li>
			<li>
				Algumas leituras (concentração por bairro, distribuição por hora) são calculadas sobre um
				recorte limitado das ocorrências do período, não sobre o total. Onde isso vale, o número
				pode subestimar.
			</li>
			<li>
				As afirmações no topo da página são aritmética sobre o recorte selecionado — magnitude,
				variação e concentração. Elas não explicam causas, e se calam quando o volume é baixo
				demais para a comparação significar alguma coisa.
			</li>
		</ul>
	</section>

	<p class="mt-12"><a href="{base}/" class="text-ink-muted">Voltar ao início</a></p>
</main>

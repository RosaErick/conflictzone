# Publicar no GitHub Pages

Runbook para quem for executar. O lado do frontend está **pronto e verificado**;
o que falta é do lado da API e da conta do GitHub. Leia o bloqueador primeiro —
ele decide se vale publicar hoje.

---

## O bloqueador: a API é HTTP, o Pages é HTTPS

Medido em 2026-08-14 contra a VM da Oracle Cloud:

```
$ curl -s -o /dev/null -w '%{http_code}' http://137.131.217.162/health/
200
$ curl -s -o /dev/null -w '%{http_code}' https://137.131.217.162/health/
000            # nem responde: não há TLS na porta 443
```

O GitHub Pages **só** serve por HTTPS. Uma página HTTPS não pode fazer requisição
a `http://` — o navegador bloqueia como *mixed content*, antes de a requisição
sair. Não existe contorno no frontend: não é CORS, não é config do Vite, não é
proxy do dev server (que só existe em `npm run dev`). Publicar hoje coloca no ar
um app que carrega, desenha o mapa e **não mostra dado nenhum**.

Segundo problema, menor, mas também bloqueante: o CORS da API não conhece o
domínio do Pages.

```
$ curl -s -I -H 'Origin: https://<usuario>.github.io' http://137.131.217.162/health/ | grep -i access-control
                # nenhum header — origem não permitida
```

### Como resolver (escolha uma)

**A. TLS na própria VM — recomendado.**
Precisa de um **domínio** apontando para `137.131.217.162`; o Let's Encrypt não
emite certificado para IP puro. Com o domínio no ar:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d api.<seu-dominio>
```

Depois, no Django, acrescentar a origem do Pages ao `CORS_ALLOWED_ORIGINS`
(`https://<usuario>.github.io`) e reiniciar o compose. Custo: R$ 0 se o domínio
já existir; senão, o preço do domínio.

**B. Proxy HTTPS na frente — R$ 0, sem domínio.**
Um Cloudflare Worker (plano free) que recebe em HTTPS e repassa para a VM em
HTTP, devolvendo os headers de CORS. Resolve os dois problemas de uma vez e o
`VITE_API_URL` passa a ser a URL do Worker. Contra: mais uma peça para manter, e
o Worker vira ponto único de falha.

### Como verificar que o bloqueador caiu

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<nova-url-da-api>/health/
# esperado: 200

curl -s -I -H 'Origin: https://<usuario>.github.io' https://<nova-url-da-api>/health/ \
  | grep -i access-control-allow-origin
# esperado: uma linha com a origem do Pages
```

Só depois dos dois passarem é que faz sentido publicar.

---

## O que já está feito no repositório

Nada aqui precisa ser refeito — está commitado e verificado com build real.

| Item | Onde | Por quê |
| --- | --- | --- |
| `paths.base` vindo de `BASE_PATH` | `vite.config.ts` | Site de **projeto** fica em `usuario.github.io/<repo>/`. Sem isso todo asset resolve para a raiz do domínio, dá 404 e o site sobe sem JS nenhum. |
| Links internos com `{base}` | `Header`, `Provenance`, `sobre`, `+error` | Com `paths.base` configurado, o próprio build falha no prerender se algum link for `/` puro. Era o caso dos cinco. |
| `static/.nojekyll` | `static/` | O SvelteKit emite `_app/`. O Jekyll, que o Pages roda por padrão, ignora diretório com `_` — o site iria ao ar sem código. |
| Fallback SPA como `404.html` | `deploy.yml` | O Pages serve `404.html` para caminho inexistente; copiar o `index.html` faz a SPA atender. |
| Workflow com `check` + testes como gate | `.github/workflows/deploy.yml` | `vite build` (esbuild) **não checa tipo**. Site quebrado no ar é pior que deploy que não aconteceu. |

Verificação já executada:

```bash
BASE_PATH=/conflictzone-svelte npm run build
grep -o '/conflictzone-svelte/_app[^"]*' build/index.html   # assets sob o base ✓
ls -a build | grep nojekyll                                  # .nojekyll copiado ✓
# build/: index.html, sobre.html, .nojekyll
```

---

## Passo a passo da publicação

1. **Criar o repositório remoto.** Hoje não há nenhum (`git remote -v` vazio).

   ```bash
   gh repo create conflictzone-svelte --public --source=. --remote=origin
   git push -u origin main
   ```

   Público não é detalhe: Pages em repositório privado exige plano pago.

2. **Ligar o Pages pelo Actions.** *Settings → Pages → Build and deployment →
   Source: **GitHub Actions***. Não escolher "Deploy from a branch" — o workflow
   já publica o artefato.

3. **Cadastrar a URL da API.** *Settings → Secrets and variables → Actions →
   Variables → New repository variable*: `VITE_API_URL` = a URL **HTTPS** da
   etapa anterior. Sem essa variável o build usa `http://127.0.0.1:8000` e o site
   não fala com nada.

4. **Publicar.** Push em `main`, ou *Actions → Deploy (GitHub Pages) → Run
   workflow*.

5. **Conferir no navegador**, em `https://<usuario>.github.io/conflictzone-svelte/`:
   - o mapa desenha tiles (basemap keyless, não depende da API);
   - o lede mostra número em vez de ficar em silêncio — **este é o teste real da
     API**, porque o lede cala quando não tem dado (ADR-011);
   - o console não tem `Mixed Content` nem erro de CORS;
   - `/sobre` abre direto pela URL, e o botão voltar retorna ao mapa com os
     filtros do deep link intactos.

### Se for domínio próprio ou site de usuário

Site de usuário (`usuario.github.io`) e domínio próprio servem na **raiz**. Nesse
caso `BASE_PATH` tem de ficar **vazio** — apagar a linha `BASE_PATH:` do
`deploy.yml`. Deixar `/<repo>` ali com o site na raiz quebra todos os assets, o
mesmo estrago ao contrário.

---

## Nota de custo

O basemap continua keyless (OpenFreeMap / OSM), o Pages é gratuito e o Actions é
gratuito em repositório público. A única linha que pode custar é o domínio da
opção A. A opção B mantém tudo em R$ 0.

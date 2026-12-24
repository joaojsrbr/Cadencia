# Cadência

Dano por rotação em Wuthering Waves, lido ao vivo da planilha [DPR Calc Results](https://docs.google.com/spreadsheets/d/1eoCTrwYIsRpacvL3KrcQpR5rwY3pbJ6gEljZdBj_DHs/), com nomes e ícones do [encore.moe](https://encore.moe).

Site: https://joaojsrbr.github.io/Cadencia/

## O que faz

- Mostra de onde vem o dano de cada personagem, por tipo e por talento.
- Compara equipes, sequências, armas e conjuntos. Clique em qualquer linha para usá-la como base: as porcentagens são recalculadas.
- Estima o efeito dos seus substatus em relação ao padrão da planilha.
- Relê a planilha a cada 5 minutos. Abas novas de personagem aparecem sozinhas na lista.
- **Sincronizar tudo** relê todas as abas de uma vez e guarda no cache.
- Guarda suas escolhas no endereço, então dá para compartilhar o link.

## Como funciona

O projeto só tem Blood e HTML. `web/index.html` é a estrutura da página, sem estilo nem script. O estilo, a lógica do site, o build, o servidor local, a sincronização e os testes são `.blood`.

Não há servidor no site publicado. O navegador busca o CSV da aba e os JSON do Encore, e o Blood, compilado para WebAssembly, lê as tabelas, faz as contas e decide o que mudar na tela. Navegadores só ligam um WebAssembly por JavaScript: esse carregador fica em `nucleo/ponte.blood` e o build o coloca na página em `dist/`.

| Arquivo | Função |
|---|---|
| `nucleo/grade.blood` | CSV para tabelas, reconhecidas pelo cabeçalho |
| `nucleo/atlas.blood` | Índice do Encore e apelidos da planilha (`SK`, `XLY`, `CoV`) |
| `nucleo/pagina.blood` | Contas e HTML |
| `nucleo/estilo.blood` | Estilo |
| `nucleo/app.blood` | Comportamento: leitura, cache do navegador, busca, escolhas, sincronização |
| `nucleo/ponte.blood` | Carregador do WebAssembly |
| `tela/` | Fronteira entre o Blood e o navegador |
| `oficina/` | Build, sincronização de `./cache` e servidor local |
| `web/` | Estrutura da página e fontes |
| `tests/dados/` | Retrato da planilha usado nos testes |

## Rodar

Precisa do [Blood](https://blood-lang.org) 0.0.22, Clang 16+, `wasm-ld` (pacote `lld`; no Windows, vem no LLVM). O npm só dá nome aos comandos.

```sh
npm start
```

Abra http://localhost:8000. Não há dependências do npm para instalar.

| Comando | O que faz |
|---|---|
| `npm run build` | Checa, testa e monta `dist/` |
| `npm run servir` | Abre o servidor local |
| `npm run sincronizar` | Relê a planilha e grava em `./cache` |

## Cache

`./cache` guarda um CSV por aba em `abas/` e o índice em `meta.json`. A pasta fica fora do Git.

- **Local:** o botão **Sincronizar tudo** pede ao servidor que releia a planilha e regrave `./cache`.
- **No GitHub Pages:** não há servidor, então o botão relê a planilha e guarda no navegador. A pasta `cache/` do site é refeita a cada publicação.
- O site abre com a leitura mais nova entre as duas. Se uma aba não responder, a leitura anterior dela é mantida.

## Limites

- A planilha pública é um espelho (`IMPORTRANGE`) de outra, privada. O site acompanha os resultados, mas não tem as fórmulas de dano.
- A API do Encore não é documentada e pode mudar sem aviso.
- O Blood é pré-alfa, sem compatibilidade entre versões. Por isso a versão está fixada em `.github/workflows/pages.yml`.
- O simulador de substatus usa `(1 + valor)^rolagens`, a definição da aba Readme da planilha. É uma estimativa.

Projeto de fã, sem vínculo com a Kuro Games, o encore.moe ou os autores da planilha.

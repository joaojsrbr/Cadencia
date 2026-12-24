# Cadência

Dano por rotação em Wuthering Waves, lido ao vivo da planilha [DPR Calc Results](https://docs.google.com/spreadsheets/d/1eoCTrwYIsRpacvL3KrcQpR5rwY3pbJ6gEljZdBj_DHs/), com nomes e ícones do [encore.moe](https://encore.moe).

Site: https://joaojsrbr.github.io/cadencia/

## O que faz

- Mostra de onde vem o dano de cada personagem, por tipo e por talento.
- Compara equipes, sequências, armas e conjuntos. Clique em qualquer linha para usá-la como base: as porcentagens são recalculadas.
- Estima o efeito dos seus substatus em relação ao padrão da planilha.
- Relê a planilha a cada 5 minutos. Abas novas de personagem aparecem sozinhas na lista.
- Guarda suas escolhas no endereço, então dá para compartilhar o link.

## Como funciona

Não há servidor. O navegador busca o CSV da aba e os JSON do Encore e entrega tudo ao Blood, compilado para WebAssembly, que lê as tabelas, faz as contas e devolve o HTML.

| Arquivo | Função |
|---|---|
| `src/grade.blood` | CSV para tabelas, reconhecidas pelo cabeçalho |
| `src/atlas.blood` | Índice do Encore e apelidos da planilha (`SK`, `XLY`, `CoV`) |
| `src/pagina.blood` | Contas e HTML |
| `src/web.blood` | Funções exportadas para o navegador |
| `web/` | Página, estilo, busca dos dados e cache |

## Rodar

Precisa do [Blood](https://blood-lang.org) 0.0.22, Clang 16+, `wasm-ld` (pacote `lld`), Node 20+ e Linux ou macOS (no Windows, use o WSL).

```sh
./build.sh
python3 -m http.server -d dist 8000
```

Abra http://localhost:8000. Abrir o `index.html` direto do disco não funciona: o Google recusa a leitura.

## Limites

- A planilha pública é um espelho (`IMPORTRANGE`) de outra, privada. O site acompanha os resultados, mas não tem as fórmulas de dano.
- A API do Encore não é documentada e pode mudar sem aviso.
- O Blood é pré-alfa, sem compatibilidade entre versões. Por isso a versão está fixada em `.github/workflows/pages.yml`.
- O simulador de substatus usa `(1 + valor)^rolagens`, a definição da aba Readme da planilha. É uma estimativa.

Projeto de fã, sem vínculo com a Kuro Games, o encore.moe ou os autores da planilha.

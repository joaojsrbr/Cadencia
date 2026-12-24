# Cadência

Compara equipes, armas, conjuntos e sequências de cada personagem de Wuthering Waves pelo dano por rotação.

[![Vídeo do Cadência: a estante de personagens, a página da Hsin com 1.955.560 de dano e a comparação de armas mudando de base com um clique](midia/cadencia.gif)](midia/cadencia.mp4)

**[Abrir o site](https://joaojsrbr.github.io/Cadencia/)** · [Ver o vídeo em 1080p](midia/cadencia.mp4)

Os números vêm da planilha [DPR Calc Results](https://docs.google.com/spreadsheets/d/1eoCTrwYIsRpacvL3KrcQpR5rwY3pbJ6gEljZdBj_DHs/), feita pela comunidade. Nomes e imagens vêm do [encore.moe](https://encore.moe).

## Usar

- Clique em uma linha para comparar as outras com ela.
- Ajuste as rolagens de substatus para estimar o dano da sua build.
- Copie o endereço para compartilhar a página com as suas escolhas.

O personagem aberto é relido a cada 5 minutos. **Sincronizar tudo** relê todos de uma vez.

## Rodar no computador

Instale o [Blood](https://blood-lang.org) 0.0.22, o LLVM (Clang 16 ou mais novo, com `wasm-ld`) e o npm. Depois:

```sh
npm start
```

O site abre em http://localhost:8000. Não precisa de `npm install`.

| Comando | O que faz |
|---|---|
| `npm run build` | Checa, testa e monta `dist/` |
| `npm run servir` | Abre o servidor local |
| `npm run sincronizar` | Relê a planilha e grava em `./cache` |

Cada push na `main` publica o site no GitHub Pages.

## Código

Tudo é Blood, menos `web/index.html`, que só tem a estrutura da página. O navegador precisa de JavaScript para iniciar o WebAssembly. Esse trecho está em `nucleo/ponte.blood`, e o build o coloca na página.

| Caminho | Conteúdo |
|---|---|
| `nucleo/grade.blood` | Leitura do CSV e reconhecimento das tabelas |
| `nucleo/atlas.blood` | Personagens, armas e apelidos da planilha (`SK`, `XLY`, `CoV`) |
| `nucleo/pagina.blood` | Contas e HTML |
| `nucleo/estilo.blood` | Estilo |
| `nucleo/app.blood` | Busca, escolhas, atualização e sincronização |
| `tela/` | Ligação com o navegador |
| `oficina/` | Build, servidor local e gravação do cache |
| `tests/dados/` | Cópia da planilha usada nos testes |

## Cache

`./cache` guarda um CSV por personagem e fica fora do Git. No computador, **Sincronizar tudo** regrava essa pasta. No site publicado, grava no navegador.

Se uma aba não responder, a leitura anterior dela continua valendo.

## Limites

- A planilha pública só traz os resultados. As fórmulas de dano ficam em outra, privada.
- O efeito dos substatus é uma estimativa: `(1 + valor)^rolagens`, como na aba Readme da planilha.
- Os cálculos usam poucas trocas de personagem. Não servem para comparar um personagem com outro.
- A API do encore.moe não tem documentação e pode mudar sem aviso.
- O Blood ainda quebra compatibilidade entre versões. A versão usada está fixada em `.github/workflows/pages.yml`.

Projeto de fã, sem vínculo com a Kuro Games, o encore.moe ou os autores da planilha.

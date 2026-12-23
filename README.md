# Jornada da Dor — versão web

Jogo sério para formação de estudantes e fisioterapeutas nos conteúdos do currículo de dor. Funciona no navegador, em celular e computador, sem instalar nada e sem servidor: pode ser publicado de graça no GitHub Pages.

**Situação:** versão piloto. O conteúdo ainda depende de revisão clínica (linhas amarelas da planilha), do Angoff dos castelos e do piloto com alunos.

## O que há nesta pasta

| Arquivo | Para que serve |
|---|---|
| `index.html` | A página do jogo |
| `app.js` | Regras do jogo (domínio com 2 acertos seguidos, estação de estudo após 2 erros, castelos, relatório de lacunas) |
| `style.css` | Visual (se adapta a celular e computador) |
| `data.js` | Questões, equívocos, leituras e castelos. **Não edite à mão:** gere a partir da planilha (veja abaixo) |
| `config.js` | Nota de corte dos castelos, coleta de respostas e texto de consentimento |
| `img/` | Mapas 3D (computador e celular), ilustrações dos reinos e o Neurinho |
| `ferramentas/gerar_dados.py` | Gera o `data.js` a partir da `Banco_dor_jogo.xlsx` |
| `ferramentas/coleta_apps_script.gs` | Código para receber as respostas numa planilha Google (opcional) |
| `.nojekyll` | Arquivo vazio que o GitHub Pages precisa; não apague |

## Testar no seu computador

Dê dois cliques em `index.html`. O jogo abre no navegador e funciona normalmente. O progresso fica salvo naquele navegador.

## Publicar no GitHub Pages (gratuito)

1. Crie uma conta em github.com, se ainda não tiver.
2. Clique em **New repository**. Dê um nome (por exemplo, `jornada-da-dor`), marque **Public** e clique em **Create repository**. No plano gratuito, o GitHub Pages só publica repositórios públicos.
3. Na página do repositório, clique em **uploading an existing file**. Arraste **todo o conteúdo desta pasta** (não a pasta em si: `index.html` precisa ficar na raiz do repositório). Clique em **Commit changes**.
   - O `.nojekyll` começa com ponto e pode ficar oculto no seu computador. Se ele não subir, crie pelo site: **Add file → Create new file**, nome `.nojekyll`, conteúdo vazio, **Commit**.
4. Vá em **Settings → Pages**. Em **Build and deployment**, escolha **Deploy from a branch**, branch **main**, pasta **/(root)**, e clique em **Save**.
5. Depois de um ou dois minutos, a página mostra o endereço do jogo, no formato `https://SEU-USUARIO.github.io/jornada-da-dor/`. Esse é o link para os alunos.

Para atualizar depois: suba de novo só os arquivos que mudaram, com o mesmo nome. O site se atualiza sozinho em um ou dois minutos.

**Endereço próprio (opcional):** em Settings → Pages → Custom domain, dá para usar um subdomínio do IFRJ, se a TI do campus criar o registro DNS.

## Corrigir ou trocar questões

A planilha `Banco_dor_jogo.xlsx` é a fonte oficial. Depois de editar:

```
pip install openpyxl
python ferramentas/gerar_dados.py Banco_dor_jogo.xlsx
```

O script confere se:
- toda alternativa errada tem retorno e equívoco;
- todo equívoco existe na aba Equivocos;
- cada fase tem pelo menos 2 questões;
- cada reino tem castelo.

Se houver problema, ele lista e **não** altera o `data.js`. Se estiver tudo certo, suba o novo `data.js` no GitHub.

Os nomes dos reinos e das fases ficam no próprio `data.js` (campo `W`).

## Nota de corte dos castelos

Em `config.js`, `NOTA_CORTE_CASTELO: 3` exige 3 acertos nas 4 etapas. Quando o Angoff terminar, troque pelo valor do painel. Hoje o valor é o mesmo para todos os castelos.

## Em busca da chave do Castelo e pontos

Antes de cada castelo há a fase **Em busca da chave do Castelo**: 5 questões de revisão sobre os equívocos acumulados até aquele reino (os mais frequentes primeiro; só questões de reinos já percorridos). Se faltarem equívocos, completa com questões do próprio reino. Com pelo menos 4 acertos (ajustável em `config.js`, `ACERTOS_CHAVE`), a pessoa recebe a chave que abre o castelo; com menos, pode repetir quantas vezes precisar, e cada tentativa traz questões diferentes sempre que o banco permite. Equívoco acertado nessa fase é considerado superado e sai da fila; errar de novo o traz de volta.

**Pontos:** 10 por questão certa (fases e busca pela chave) e 25 por etapa certa no castelo, somados quando o castelo é vencido. Acertar todas as 5 dá a chave dourada, que dobra os pontos do castelo. **Os pontos não mudam a aprovação**: o castelo continua exigindo a nota de corte de `config.js`.

## Coleta de respostas para a análise de itens (opcional)

Sem configuração, nada sai do navegador da pessoa. Mesmo assim, cada pessoa pode baixar as próprias respostas em ⋮ → **Baixar minhas respostas (CSV)**.

Para receber as respostas numa planilha Google:

1. Crie uma planilha Google. Vá em **Extensões → Apps Script**.
2. Apague o conteúdo e cole o arquivo `ferramentas/coleta_apps_script.gs`. Salve.
3. Clique em **Implantar → Nova implantação**, tipo **App da Web**:
   - **Executar como:** você;
   - **Quem pode acessar:** qualquer pessoa.

   Depois clique em **Implantar** e autorize.
4. Copie o endereço que termina em `/exec` e cole em `config.js`, no campo `LOG_URL`. Suba o `config.js` no GitHub.

Com `LOG_URL` preenchido, o jogo pede consentimento na primeira visita e só envia se a pessoa aceitar.

**O que é enviado:**
- um código aleatório (não o nome);
- o horário;
- a fase e a questão;
- a alternativa marcada e o gabarito;
- se acertou e o equívoco;
- o resultado do castelo.

As colunas batem com a aba `Analise_itens_piloto`.

**Antes de coletar dados de alunos para pesquisa ou publicação:**
- aprove o projeto no CEP (Plataforma Brasil);
- troque o texto de `CONSENTIMENTO` em `config.js` pelo TCLE aprovado;
- verifique a LGPD com a instituição.

## Antes de abrir ao público

- [ ] Revisão clínica das questões reescritas e novas (linhas amarelas)
- [ ] Gabaritos das questões 107 e 131 confirmados
- [ ] Angoff dos castelos e nota de corte em `config.js`
- [ ] Piloto com alunos e análise de itens
- [x] Licenças definidas: conteúdo CC BY-NC-SA 4.0 e código PolyForm Noncommercial 1.0.0
- [x] Aviso de não afiliação à IASP incluído no jogo
- [ ] Confirmação com o NIT do IFRJ sobre a titularidade, se o jogo for produto institucional

## Licença

© 2026 Prof. Felipe Reis, PhD · Pesquisa em Dor (www.pesquisaemdor.com.br). Uso livre, sem fins comerciais.

- **Conteúdo** (questões, explicações, casos clínicos, leituras, textos e imagens da pasta `img/`): [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br). Detalhes em `LICENSE-CONTEUDO.md`.
- **Código** (`index.html`, `app.js`, `style.css`, `config.js`, `ferramentas/`): [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). Texto completo em `LICENSE`.

Elaborado com base no currículo de dor da IASP para fisioterapia; não afiliado nem endossado pela IASP.

Material educacional para formação profissional. Não substitui o julgamento clínico nem orientação individual a pacientes.

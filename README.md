<div align="center">
    <img src="./logo/logo-128.png" alt="Logotipo do Tradutor Local"/>
    <h1>Tradutor Local</h1>
    <h3>Extensão para Chrome e Vivaldi com tradução por Ollama local</h3>
    <p><strong>Versão 1.0.0</strong></p>
</div>

O Tradutor Local traduz somente o trecho selecionado pelo usuário entre idiomas configuráveis. A tradução substitui a seleção original e preserva o restante da página ou do campo de texto.

O processamento é feito por um modelo local servido pelo Ollama. A extensão não possui backend próprio, não usa chave de API e não envia a página completa nem o contexto ao redor da seleção.

## Recursos da versão 1.0

- Tradução bidirecional entre português brasileiro, inglês, espanhol e japonês, em pares configuráveis.
- Detecção automática do idioma de origem com destino fixo selecionável.
- Atalho padrão `Ctrl+Shift+K`.
- Suporte a texto selecionado em páginas, `input`, `textarea` e áreas editáveis compatíveis.
- Modelos disponíveis:
  - `qwen3.5:9b` como padrão.
  - `gemma4:12b` como alternativa.
- Execução sem raciocínio prolongado: `think = false`.
- Configuração do modelo e endereço do Ollama.
- Diagnóstico da disponibilidade do Ollama e dos modelos instalados.
- Feedback visual de carregamento, sucesso e erro.
- Preservação da seleção original em caso de falha.
- Preservação de parágrafos, linhas em branco e quebras de linha durante a tradução.
- Restauração instantânea do último texto traduzido na mesma página, sem consultar o Ollama.
- Último par original/tradução mantido apenas em memória, sem histórico persistente.

## Requisitos

- Windows.
- Chrome ou Vivaldi com suporte a extensões Manifest V3.
- Ollama instalado e em execução.
- Pelo menos um dos modelos configurados:

```powershell
ollama pull qwen3.5:9b
ollama pull gemma4:12b
```

O modelo padrão é `qwen3.5:9b`.

## Instalação da extensão

1. Abra `chrome://extensions` no Chrome ou `vivaldi://extensions` no Vivaldi.
2. Habilite o modo desenvolvedor.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta raiz deste projeto.
5. Recarregue a extensão após alterações no Manifest ou no service worker.

## Configuração do Ollama

Confirme o serviço local:

```powershell
Invoke-RestMethod http://localhost:11434/api/tags
```

Para permitir que a extensão acesse o Ollama pelo navegador, configure `OLLAMA_ORIGINS`.

Primeiro, obtenha o ID da extensão em `chrome://extensions` ou `vivaldi://extensions`.

```powershell
[Environment]::SetEnvironmentVariable(
    "OLLAMA_ORIGINS",
    "chrome-extension://SEU_ID_DA_EXTENSÃO",
    "User"
)
```

Feche completamente o Ollama pela bandeja do Windows e inicie-o novamente.

Verifique a variável configurada:

```powershell
Get-ChildItem Env:OLLAMA_ORIGINS
```

## Uso

1. Abra a página de opções da extensão.
2. Confirme o modelo e o endereço `http://localhost:11434`.
3. Clique em **Testar Ollama e modelo**.
4. Clique no ícone da extensão e selecione os idiomas no popup (salvos automaticamente).
5. Selecione um trecho no idioma de origem.
6. Pressione `Ctrl+Shift+K`.
7. Confirme que somente a seleção foi substituída.

### Seleção de idiomas

No popup, escolha dois idiomas diferentes. A extensão detecta qual dos dois está no trecho e traduz para o outro. Por exemplo, português e japonês permitem traduzir nos dois sentidos.

Com **Detectar automaticamente** no idioma 1, o idioma 2 é sempre o destino. Assim, para traduzir qualquer idioma para português, selecione detecção automática e português. A detecção depende do modelo e pode falhar, especialmente em textos curtos. No modo de par, se o texto não pertencer a nenhum dos dois idiomas, o prompt solicita tradução para o idioma 2.

As preferências de idioma são salvas localmente e permanecem após fechar o navegador. A restauração do último texto continua disponível independentemente do par selecionado.

### Restaurar o texto original

1. Traduza um trecho normalmente com `Ctrl+Shift+K`.
2. Selecione exatamente o texto traduzido e pressione o mesmo atalho.
3. A extensão restaura o texto original sem chamar o Ollama.

A comparação é exata, incluindo espaços, pontuação e maiúsculas. Se a seleção for diferente, ela será enviada para tradução normalmente. Apenas o último par de cada página é mantido; uma nova tradução bem-sucedida substitui o par anterior. Após restaurar, o par é descartado. Recarregar ou navegar para outra página também descarta a memória. A reversão não funciona como um histórico de múltiplas traduções.

O Ollama pode demorar cerca de 40 segundos ou mais na primeira carga de um modelo
grande. A tradução aguarda até 3 minutos antes de cancelar a operação.
O modelo permanece carregado por até 2 minutos entre traduções. Após reiniciar o
Windows, a extensão tenta aguardar o Ollama iniciar antes da primeira tradução.

Para alterar o atalho:

1. Abra `chrome://extensions/shortcuts` no Chrome ou `vivaldi://extensions/shortcuts` no Vivaldi.
2. Localize **Traduzir o trecho selecionado**.
3. Configure um novo atalho.

## Arquitetura

```text
Atalho do navegador
  -> service worker
  -> content script: captura e comparação com a última tradução
     -> se coincidir: restaura o original sem IA
     -> caso contrário: Ollama local em http://localhost:11434/api/chat
  -> content script: substituição da seleção e registro do par em memória
```

Estrutura principal:

```text
manifest.json
service-worker.js
foreground.js
services/
  ollama.js
  prompts.js
popup/
settings/
docs/
```

O módulo `services/ollama.js` concentra a comunicação HTTP. O prompt de tradução fica em `services/prompts.js`, e a captura/substituição da seleção fica em `foreground.js`.

## Página de testes

Uma página local de testes está disponível em:

- [docs/teste-traducao.html](./docs/teste-traducao.html)

Ela contém um `input` e textos em português e inglês para validação manual.

## Privacidade

- O texto selecionado é enviado somente ao Ollama executado nesta máquina.
- Não é enviado URL da página, página completa ou contexto ao redor da seleção.
- O último par original/tradução é mantido temporariamente na memória da página para permitir a restauração. Não é gravado em armazenamento persistente pela extensão.
- Não é necessário adicionar chave de API.
- Não expor a API local à rede sem necessidade.

## Limitações conhecidas

- Páginas internas do navegador e páginas protegidas podem impedir a execução.
- Editores complexos podem exigir tratamento específico além de `input`, `textarea` e áreas editáveis comuns.
- O CORS do Ollama precisa estar configurado para a origem da extensão.
- A restauração exige selecionar exatamente a última tradução da página; alterações no texto impedem a correspondência.
- A disponibilidade e o consumo da GPU dependem da instalação local do Ollama e do modelo selecionado.

## Desenvolvimento

Validar os arquivos JavaScript:

```powershell
Get-ChildItem -Recurse -File -Filter "*.js" |
    ForEach-Object { node --check $_.FullName }
```

Validar o Manifest como JSON:

```powershell
node -e "console.log(JSON.parse(require('fs').readFileSync('manifest.json','utf8')).name)"
```

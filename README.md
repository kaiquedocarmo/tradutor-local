<div align="center">
    <img src="./logo/logo-128.png" alt="Logotipo do Tradutor Local"/>
    <h1>Tradutor Local</h1>
    <h3>Extensão para Chrome e Vivaldi com tradução por Ollama local</h3>
    <p><strong>Versão 1.0.0</strong></p>
</div>

O Tradutor Local traduz somente o trecho selecionado pelo usuário em português ou inglês. A tradução substitui a seleção original e preserva o restante da página ou do campo de texto.

O processamento é feito por um modelo local servido pelo Ollama. A extensão não possui backend próprio, não usa chave de API e não envia a página completa nem o contexto ao redor da seleção.

## Recursos da versão 1.0

- Tradução bidirecional entre português brasileiro e inglês.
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
- Nenhum histórico ou conteúdo traduzido persistido pela extensão.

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
4. Selecione um trecho em português ou inglês.
5. Pressione `Ctrl+Shift+K`.
6. Confirme que somente a seleção foi substituída.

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
  -> Ollama local em http://localhost:11434/api/chat
  -> content script
  -> substituição da seleção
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
- O texto não é armazenado pela extensão.
- Não é necessário adicionar chave de API.
- Não expor a API local à rede sem necessidade.

## Limitações conhecidas

- Páginas internas do navegador e páginas protegidas podem impedir a execução.
- Editores complexos podem exigir tratamento específico além de `input`, `textarea` e áreas editáveis comuns.
- O CORS do Ollama precisa estar configurado para a origem da extensão.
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

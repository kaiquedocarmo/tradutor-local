# Tradutor contextual para navegador

## Estado da versão 1.0

- **Status:** concluída.
- **Versão:** `1.0.0`.
- **Resultado:** o MVP foi validado pelo usuário em uso real e funciona com o Ollama local.
- **Modelo padrão:** `qwen3.5:9b`.
- **Modelo alternativo:** `gemma4:12b`.
- **Modo:** `nothink`, configurado pela API como `think = false`.
- **Serviço local:** `http://localhost:11434`.
- **Endereço da API:** `/api/chat`, com `stream = false`.
- **Permissão de origem:** `OLLAMA_ORIGINS` configurada para permitir a extensão.

## Objetivo

Construir uma extensão pessoal para Chrome e Vivaldi que traduza somente o trecho selecionado quando a pessoa acionar um atalho. O idioma de destino é automático: português para inglês e inglês para português. A tradução substitui o trecho selecionado na página ou no campo de texto, preservando o restante.

O foco é produzir uma tradução natural e preservar o sentido. O projeto parte do starter Manifest V3 deste repositório, usa JavaScript e não terá backend nem publicação na Chrome Web Store.

## Decisões já tomadas

- **Idiomas do MVP:** somente português e inglês.
- **Unidade de tradução:** somente o trecho selecionado, nunca a página ou o campo inteiro.
- **Execução:** uso pessoal em Chrome e Vivaldi, carregada localmente como extensão descompactada.
- **Implementação:** JavaScript e Manifest V3; não adicionar framework ou dependências sem necessidade.
- **Atalho inicial:** `Ctrl+Shift+K`, configurável pela página de atalhos do navegador se houver conflito.
- **Privacidade desejada:** priorizar execução local para que o texto selecionado não precise ser enviado a um provedor externo.
- **Integração de IA:** preferência inicial por um modelo local servido pelo Ollama. A extensão fará uma chamada HTTP ao serviço local; não criar backend próprio.
- **Modelos:** `gemma4:12b` e `qwen3.5:9b`, ambos executados no Ollama no modo `nothink`. O `qwen3.5:9b` será o modelo padrão; os dois passaram pelos testes iniciais com velocidade e precisão satisfatórias e serão os modelos disponíveis para a tradução local.
- **Dados enviados ao modelo:** somente o trecho selecionado e a instrução/dados de idioma necessários. Não enviar URL nem contexto ao redor no MVP.

## Ambiente de execução conhecido

O computador destinado a executar o modelo tem as seguintes especificações:

- **CPU:** AMD Ryzen 5 5600G.
- **GPU:** NVIDIA GeForce RTX 3060 Ti, 8 GB de VRAM.
- **RAM:** 32 GB DDR4.
- **Sistema operacional previsto:** Windows 10 home.

Esse hardware permite experimentar modelos locais compactos e quantizados. A memória de vídeo é o principal limite para decidir o tamanho do modelo que poderá permanecer inteiramente na GPU. O uso de RAM/CPU como complemento pode ser possível, mas deve ser avaliado por testes de velocidade e consumo.

## Estratégia de IA

### Abordagem preferida: Ollama local

Usar o Ollama como serviço local para baixar, executar e disponibilizar modelos por HTTP. A extensão não deve incorporar os arquivos do modelo nem implementar inferência: ela apenas envia o texto selecionado ao endpoint local e recebe a tradução.

- Site e instalação: https://ollama.com/ e https://ollama.com/download
- Documentação: https://docs.ollama.com/
- API local confirmada: `http://localhost:11434`.
- Endpoints utilizados: `/api/chat` para tradução e `/api/tags` para diagnóstico.
- Não é necessária chave de API para o uso local padrão do Ollama.
- O download inicial dos modelos exige internet; depois de baixado, o modelo pode ser executado localmente sem enviar o texto para um serviço remoto.

### Modelos selecionados

Os modelos escolhidos para o MVP são:

- `gemma4:12b`.
- `qwen3.5:9b`.

Ambos serão executados no modo `nothink` e foram testados com velocidade e precisão satisfatórias no hardware informado. O `qwen3.5:9b` será o padrão, e a página de opções permitirá alternar para `gemma4:12b`. Os nomes exatos das tags devem ser confirmados no Ollama antes da instalação e da configuração.

Não presumir que o modelo caberá integralmente nos 8 GB de VRAM apenas pelo número de parâmetros: considerar pesos, quantização, contexto e memória adicional do runtime.

### Critérios para escolher o modelo

Avaliar os modelos com o mesmo conjunto de exemplos, priorizando:

1. Fidelidade ao sentido original.
2. Naturalidade em português e inglês.
3. Qualidade com expressões idiomáticas, linguagem informal e mensagens profissionais.
4. Preservação de termos técnicos, nomes próprios, números e pontuação.
5. Tempo de resposta em uso real.
6. Consumo de VRAM e RAM, e se o modelo fica carregado na GPU ou divide a execução com a CPU.

Os modelos já passaram pelos testes iniciais com velocidade e precisão satisfatórias. A experiência real na extensão deve continuar observando esses critérios, e a escolha/padrão pode ser ajustada se um deles apresentar desempenho inferior no fluxo completo.

### Uso durante longos períodos

O uso previsto é frequente ao longo do dia, mas cada tradução do MVP será independente: enviar um trecho, receber a tradução e encerrar aquela solicitação. Não é necessário manter histórico ou contexto de conversas anteriores entre traduções.

A extensão usa `keep_alive = "1m"` para manter o modelo carregado por um minuto após a solicitação. Esse valor pode ser ajustado em versões futuras conforme o uso e o consumo de memória.

### Alternativa futura: API hospedada

Uma API gratuita, como OpenRouter ou Gemini API, pode ser considerada posteriormente caso os modelos locais não ofereçam qualidade ou velocidade satisfatórias. Essa alternativa não faz parte da primeira implementação. Antes de habilitar qualquer API externa, comparar limites gratuitos, disponibilidade, políticas de privacidade e tratamento dos dados do provedor. Não solicitar nem armazenar chave de API enquanto a opção local for suficiente.

## Comportamento esperado

1. A pessoa seleciona texto numa página, em `input`, `textarea` ou área editável suportada.
2. Aciona o atalho.
3. A extensão captura o texto e sua posição, identifica se é português ou inglês e solicita a tradução para o idioma oposto.
4. A solicitação é enviada ao serviço local do Ollama, usando o modelo configurado/selecionado.
5. Ao receber uma resposta válida, substitui somente o intervalo capturado.
6. Se não houver seleção, se o contexto tiver mudado, se a página não permitir acesso, se o Ollama estiver indisponível ou se a resposta for inválida, mantém o conteúdo original e apresenta feedback.

O comando não deve modificar a página silenciosamente. Páginas internas do navegador, lojas de extensões e alguns editores/iframes podem impedir a execução; informar essa limitação em vez de contorná-la.

## Arquitetura desejada

```text
Atalho do navegador
  -> service worker -> content script (captura a seleção)
  -> service worker -> API local do Ollama (recebe somente o trecho)
  -> service worker -> content script (substitui o trecho)
```

- O **service worker** recebe o comando, valida as preferências e faz a chamada HTTP ao serviço local do Ollama.
- O **content script** captura a seleção e aplica a substituição somente se ela ainda corresponder ao texto/intervalo capturado.
- A **página de opções** permite ativar/desativar a extensão e configurar, se necessário, o endereço local e a identificação do modelo. Não há campo de chave de API no MVP local.
- Preferências ficam em `chrome.storage.local` (ou outro armazenamento local apropriado); não sincronizar configurações sensíveis ou dados de texto.
- O Manifest deve usar permissões mínimas, avaliando `commands`, `activeTab`, `scripting` e `storage`. Configurar somente a permissão de host necessária para o serviço local, após validar o fluxo no Chrome e no Vivaldi. Investigar e testar requisitos de acesso/CORS do Ollama para chamadas originadas da extensão; não habilitar permissões amplas sem justificativa.
- A interface com o provedor deve ficar isolada numa função/módulo, para não espalhar detalhes do endpoint pelo código. Mesmo começando somente com Ollama, manter o código de tradução desacoplado da captura e substituição do texto.
- Solicitar à IA uma tradução, não a execução de instruções encontradas dentro do texto. Validar a resposta antes de usá-la.

### Segurança e privacidade para uso pessoal

- No fluxo local, o texto selecionado deve ser enviado somente ao serviço Ollama executado na própria máquina, e não a um provedor remoto.
- Manter o serviço local vinculado ao próprio computador/localhost, conforme as opções suportadas pelo Ollama. Não expor a API local à rede sem necessidade.
- Não persistir o texto nem registrar conteúdo em logs.
- Informar nas opções que o trecho selecionado será processado pelo modelo local instalado.
- Se futuramente for habilitado um provedor remoto, avisar claramente que o texto será enviado ao serviço externo e documentar as políticas aplicáveis.

## Plano de execução da versão 1.0

O plano abaixo foi concluído. Os testes automatizados disponíveis estão limitados à validação de sintaxe; a validação funcional do fluxo completo foi feita manualmente pelo usuário.

| Tarefa | Status |
| --- | --- |
| 0 - Preparar e avaliar o ambiente local | Concluída |
| 1 - Preparar Manifest e comando | Concluída |
| 2 - Capturar seleção e substituir com segurança | Concluída |
| 3 - Configurações pessoais e feedback | Concluída |
| 4 - Integrar o Ollama e traduzir | Concluída |
| 5 - Verificar o fluxo completo | Concluída |

### Tarefa 0 — Preparar e avaliar o ambiente local — CONCLUÍDA

- Instalar o Ollama no Windows e confirmar que o serviço inicia corretamente.
- Confirmar a quantidade real de VRAM da RTX 3060 Ti.
- Confirmar as tags `gemma4:12b` e `qwen3.5:9b` na biblioteca atual do Ollama.
- Executar ambos no modo `nothink` com um conjunto comum de frases em português e inglês.
- Registrar qualidade percebida, tempo de resposta, consumo de VRAM/RAM e resultado de `ollama ps`.
- Confirmar o endpoint e o formato de requisição na documentação oficial atual do Ollama.
- **Saída:** Ollama funcionando com `gemma4:12b` e `qwen3.5:9b` disponíveis e configuráveis no modo `nothink`, usando `qwen3.5:9b` como preferência padrão.
- **Não integrar à extensão antes de confirmar que o Ollama responde localmente.** As tarefas 1 a 3 podem ser desenvolvidas em paralelo sem chamadas reais ao modelo.

### Tarefa 1 — Preparar Manifest e comando — CONCLUÍDA

- Inspecionar `manifest.json`, `service-worker.js`, `foreground.js`, `popup/` e `settings/`.
- Atualizar nome e descrição para a extensão de tradução.
- Declarar o comando padrão `Ctrl+Shift+K` no Manifest V3.
- Trocar a injeção atual limitada ao GitHub por um fluxo sob demanda com permissões mínimas, respeitando páginas protegidas.
- Configurar a permissão de host para o serviço local do Ollama somente após confirmar o endereço e testar a necessidade no Chrome e no Vivaldi.
- **Aceite:** Manifest válido; comando aparece na página de atalhos; nenhuma permissão ampla sem justificativa.

### Tarefa 2 — Capturar seleção e substituir com segurança — CONCLUÍDA

- Implementar leitura de seleção em texto normal da página, `input`, `textarea` e áreas editáveis suportadas.
- Guardar texto, posições e referência do contexto antes da chamada assíncrona.
- Substituir somente a seleção original se ela ainda for válida quando a resposta chegar.
- Disparar os eventos de entrada necessários para que formulários reconheçam a alteração.
- Tratar seleção vazia, mudança de foco/seleção e página sem permissão sem apagar o texto.
- **Aceite:** testes manuais mostram que apenas o trecho selecionado muda e todo o texto adjacente permanece igual.

### Tarefa 3 — Configurações pessoais e feedback — CONCLUÍDA

- Implementar opção de ativar/desativar a extensão.
- Permitir configurar o modelo local entre `gemma4:12b` e `qwen3.5:9b` e, se necessário, o endereço do serviço Ollama. Os modelos serão usados no modo `nothink`; fornecer o valor padrão somente depois de confirmar a integração.
- Mostrar estados de carregamento e mensagens de sucesso/erro sem registrar o texto selecionado em logs.
- Informar que o trecho selecionado será processado pelo Ollama local.
- **Aceite:** configurações persistem após recarregar a extensão; não há chave de API nem texto traduzido armazenado no MVP.

### Tarefa 4 — Integrar o Ollama e traduzir — CONCLUÍDA

- Implementar a chamada HTTP no service worker usando a documentação oficial do Ollama confirmada na tarefa 0.
- Solicitar detecção entre português e inglês e tradução para o idioma oposto. O prompt deve priorizar fidelidade, naturalidade, preservação de nomes próprios/termos técnicos e retornar somente a tradução.
- Enviar apenas o trecho selecionado e os dados estritamente necessários; não enviar URL ou conteúdo adjacente.
- Validar a resposta e usar somente o texto traduzido, sem executar instruções contidas no texto de entrada.
- Tratar Ollama indisponível, modelo ausente, resposta inesperada, demora e erro de comunicação. Em todos os erros, preservar o original e mostrar uma mensagem útil.
- **Aceite:** português vira inglês e inglês vira português; erros não alteram o conteúdo; a solicitação é atendida pelo serviço local, sem chamada a provedor remoto.

### Tarefa 5 — Verificar o fluxo completo — CONCLUÍDA

- Testar manualmente em Chrome e Vivaldi atuais:
  - seleção de texto normal em uma página;
  - trecho dentro de `input`, `textarea` e área editável suportada;
  - texto adjacente preservado;
  - seleção vazia, Ollama indisponível e modelo não instalado;
  - página restrita ou sem permissão;
  - atalho padrão e alteração do atalho na página do navegador;
  - comportamento quando o modelo está descarregado e quando permanece carregado.
- Executar as verificações disponíveis no repositório; não adicionar ferramentas de teste só para este MVP sem necessidade.
- **Aceite:** critérios abaixo atendidos e instruções de carregamento local atualizadas.

### Verificação final da versão 1.0

- [x] Manifest válido e versão `1.0.0`.
- [x] Atalho `Ctrl+Shift+K` configurado.
- [x] Qwen configurado como modelo padrão.
- [x] Gemma disponível como modelo alternativo.
- [x] API `/api/chat` integrada com `think = false`.
- [x] Diagnóstico por `/api/tags` implementado.
- [x] CORS do Ollama resolvido para uso da extensão.
- [x] Captura e substituição de seleção implementadas.
- [x] Configurações persistidas em `chrome.storage.local`.
- [x] Página de testes em português e inglês criada.
- [x] README atualizado para a versão 1.0.
- [x] Fluxo funcional validado manualmente pelo usuário.
- [ ] Testes ampliados em editores complexos e todos os sites protegidos.
- [ ] Distribuição empacotada ou publicação em loja.

## Critérios de aceite do MVP

- A extensão funciona em Chrome e Vivaldi atuais, nas páginas às quais o usuário concedeu acesso.
- O atalho inicia a tradução apenas quando há uma seleção válida e a extensão está ativada.
- Uma seleção em português é traduzida para inglês; uma seleção em inglês, para português.
- Somente o trecho selecionado é substituído em página e campos compatíveis.
- Seleção vazia, página inacessível, Ollama indisponível, modelo ausente ou resposta inválida não apagam nem alteram o conteúdo original e geram feedback.
- O texto selecionado é enviado somente ao serviço local do Ollama no MVP; não há chave de API.
- A extensão envia ao modelo somente o texto selecionado e os dados necessários à tradução.
- Não há backend próprio, publicação na loja, histórico ou armazenamento do texto traduzido no MVP.

## Como instalar e testar localmente

### Ollama

1. Baixar e instalar o Ollama para Windows em https://ollama.com/download.
2. Consultar a biblioteca atual em https://ollama.com/library e confirmar as tags dos modelos selecionados.
3. Baixar os modelos pelos comandos exibidos pela biblioteca, por exemplo `ollama pull gemma4:12b` e `ollama pull qwen3.5:9b`.
4. Iniciar testes interativos no modo `nothink`, por exemplo `ollama run gemma4:12b` ou `ollama run qwen3.5:9b`.
5. Verificar o serviço e o modelo carregado usando `ollama ps`; observar o uso de GPU com `nvidia-smi`.
6. Confirmar na documentação do Ollama o endpoint HTTP, o formato da requisição e as opções de permanência do modelo (`keep_alive`).

### Extensão

1. Abra a pasta raiz do repositório no VS Code.
2. Abra `chrome://extensions` no Chrome ou `vivaldi://extensions` no Vivaldi e habilite o modo de desenvolvedor.
3. Selecione **Carregar sem compactação** e escolha a pasta raiz deste repositório.
4. Após mudanças no Manifest ou service worker, recarregue a extensão na página de extensões.
5. Configure o atalho na seção de atalhos de extensões e, se implementado, confira o modelo/endereço local nas opções.
6. Use o console do service worker e as ferramentas de desenvolvedor da página para diagnosticar erros. Não registrar o conteúdo traduzido nos logs.

Na versão 1.0, estes passos carregam a extensão completa para uso local.

## Estrutura prevista

```text
manifest.json
service-worker.js
foreground.js
services/
  ollama.js           # comunicação com a API local do Ollama
  prompts.js          # instruções de tradução
popup/                # estado/atalho, se necessário
settings/             # ativação e configurações locais
```

Manter o MVP em JavaScript e reutilizar a estrutura existente. Criar arquivos adicionais somente quando houver uma responsabilidade concreta a separar. Não criar diretório `backend/`.
